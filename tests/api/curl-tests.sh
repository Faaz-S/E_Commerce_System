#!/usr/bin/env bash
# Backend tests for the cart, checkout and payment endpoints, using curl.
#
# Run from the repository root while the store is running (npm run dev):
#   bash tests/api/curl-tests.sh
# On Windows, run it in Git Bash. It needs curl and Node.js, which Git Bash and
# the project already provide.
#
# Settings (optional environment variables):
#   BASE_URL        default http://localhost:3000
#   ADMIN_EMAIL     default admin@signal.example      (the seeded demo admin)
#   ADMIN_PASSWORD  default SignalAdmin!26
#
# The script creates its own test product and customer, so it doesn't depend on
# the seed data's stock levels. It removes the product at the end. It also moves
# the payment service's request counter, so don't run it against the live demo
# right before presenting.

set -u

BASE_URL="${BASE_URL:-http://localhost:3000}"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@signal.example}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-SignalAdmin!26}"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
BUYER_JAR="$WORK/buyer.cookies"   # starts as a guest, then registers
ADMIN_JAR="$WORK/admin.cookies"
GUEST_JAR="$WORK/guest.cookies"   # never signs in
PASS=0
FAIL=0
STATUS=""
BODY=""

# ---------------------------------------------------------------- helpers

# call METHOD PATH JAR [JSON_BODY] [CONTENT_TYPE]
# Sends a request and stores the response in $STATUS and $BODY.
call() {
  local method="$1" path="$2" jar="$3" data="${4:-}" type="${5:-application/json}"
  local args=(-s -o "$WORK/body" -w "%{http_code}" -X "$method" -b "$jar" -c "$jar")
  if [ -n "$data" ]; then args+=(-H "Content-Type: $type" --data-raw "$data"); fi
  STATUS="$(curl "${args[@]}" "$BASE_URL$path")"
  BODY="$(cat "$WORK/body")"
}

# get EXPRESSION: reads a value from $BODY, e.g. get '.cart.items.length'
get() {
  printf '%s' "$BODY" | node -e '
    let s = ""; process.stdin.on("data", (c) => s += c).on("end", () => {
      try { const d = JSON.parse(s); const v = eval("d" + process.argv[1]); console.log(typeof v === "object" ? JSON.stringify(v) : v); }
      catch { console.log(""); }
    });' "$1"
}

# check NAME EXPECTED_STATUS [EXPRESSION EXPECTED_VALUE]...
check() {
  local name="$1" expected="$2"; shift 2
  local problems=""
  [ "$STATUS" = "$expected" ] || problems="status $STATUS, expected $expected"
  while [ $# -ge 2 ]; do
    local actual; actual="$(get "$1")"
    [ "$actual" = "$2" ] || problems="${problems:+$problems; }$1 = '$actual', expected '$2'"
    shift 2
  done
  if [ -z "$problems" ]; then
    PASS=$((PASS + 1)); printf '  \033[32mPASS\033[0m %s\n' "$name"
  else
    FAIL=$((FAIL + 1)); printf '  \033[31mFAIL\033[0m %s (%s)\n         body: %.300s\n' "$name" "$problems" "$BODY"
  fi
}

uuid() { node -e 'console.log(crypto.randomUUID())'; }
section() { printf '\n\033[1m%s\033[0m\n' "$1"; }

ADDRESS='{"name":"Curl Tester","line1":"4700 Keele St","line2":"","city":"Toronto","region":"ON","postal":"M3J 1P3","country":"Canada"}'
checkout_body() { # checkout_body REQUEST_ID TOTAL [EXTRA_JSON_FIELDS]
  printf '{"requestId":"%s","expectedTotal":%s,"shipping":%s,"billing":%s,"payment":"visa"%s}' "$1" "$2" "$ADDRESS" "$ADDRESS" "${3:-}"
}

# ---------------------------------------------------------------- setup

section "Setup"
call POST /api/auth/login "$ADMIN_JAR" "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}"
check "admin signs in" 200
if [ "$STATUS" != 200 ]; then echo "Cannot sign in as admin at $BASE_URL. Is the store running and seeded?"; exit 1; fi

call POST /api/admin/products "$ADMIN_JAR" '{"name":"Curl test headset '"$RANDOM"'","brand":"CurlTest","category":"Audio","price":4999,"stock":2,"description":"Created by tests/api/curl-tests.sh.","quality":"New","image":"/images/headphones.jpg","featured":false}'
check "admin creates a test product with 2 in stock" 201 .product.stock 2
PRODUCT_ID="$(get .product.id)"
SLUG="$(get .product.slug)"
PRICE=4999

# ---------------------------------------------------------------- cart

section "Cart (guest)"
call GET /api/cart "$BUYER_JAR"
check "GET /api/cart returns an empty cart for a new guest" 200 .count 0 .total 0

call POST /api/cart "$BUYER_JAR" "{\"productId\":\"$PRODUCT_ID\",\"quantity\":1}"
check "POST /api/cart adds an item" 201 .count 1 .total "$PRICE" ".items[0].quantity" 1

call POST /api/cart "$BUYER_JAR" "{\"productId\":\"$PRODUCT_ID\",\"quantity\":5}"
check "POST /api/cart over stock is rejected" 409 ".error.startsWith('Only 2 units of')" true

call GET /api/cart "$BUYER_JAR"
check "cart is unchanged after the over-stock request" 200 .count 1

call POST /api/cart "$BUYER_JAR" "{\"productId\":\"$PRODUCT_ID\",\"quantity\":0}"
check "POST /api/cart with quantity 0 is a validation error" 400

call POST /api/cart "$BUYER_JAR" '{"productId":"does-not-exist","quantity":1}'
check "POST /api/cart with an unknown product returns 404" 404 .error "This product is no longer available."

call POST /api/cart "$BUYER_JAR" "productId=$PRODUCT_ID" "text/plain"
check "POST /api/cart with a non-JSON body returns 415" 415 .error "Send data as JSON."

call PATCH "/api/cart/$PRODUCT_ID" "$BUYER_JAR" '{"quantity":2}'
check "PATCH /api/cart/:id sets the quantity and updates the total" 200 .count 2 .total $((PRICE * 2))

call PATCH "/api/cart/$PRODUCT_ID" "$BUYER_JAR" '{"quantity":3}'
check "PATCH /api/cart/:id above stock is rejected" 409

call PATCH "/api/cart/$PRODUCT_ID" "$BUYER_JAR" '{"quantity":1}'
check "PATCH /api/cart/:id lowers the quantity" 200 .count 1 .total "$PRICE"

call DELETE "/api/cart/$PRODUCT_ID" "$BUYER_JAR"
check "DELETE /api/cart/:id removes the item" 200 .count 0 .total 0

call PATCH "/api/cart/$PRODUCT_ID" "$BUYER_JAR" '{"quantity":1}'
check "PATCH on an item that isn't in the cart returns 404" 404

call POST /api/cart "$BUYER_JAR" "{\"productId\":\"$PRODUCT_ID\",\"quantity\":1}"
check "add the item again for checkout" 201 .count 1

# ---------------------------------------------------------------- checkout

section "Checkout"
call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$(uuid)" "$PRICE")"
check "checkout as a guest requires sign-in" 401 .error "Please sign in to continue."

BUYER_EMAIL="curl-$(uuid)@signal.example"
call POST /api/auth/register "$BUYER_JAR" "{\"name\":\"Curl Tester\",\"email\":\"$BUYER_EMAIL\",\"phone\":\"\",\"password\":\"CurlTester!26\",\"shipping\":$ADDRESS,\"billing\":$ADDRESS,\"payment\":\"visa\"}"
check "register a customer from the guest session" 201

call GET /api/cart "$BUYER_JAR"
check "the guest cart is kept after registering" 200 .count 1

call GET /api/account "$BUYER_JAR"
check "GET /api/account loads the saved address and card" 200 .user.shipping.city Toronto .user.payment visa

call POST /api/checkout "$BUYER_JAR" "{\"requestId\":\"$(uuid)\",\"expectedTotal\":$PRICE,\"payment\":\"visa\"}"
check "checkout without addresses is a validation error" 400

call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$(uuid)" "$PRICE" ',"payment":"4111111111111111"')"
check "checkout with a real card number is rejected" 400

call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$(uuid)" 1)"
check "checkout with an out-of-date total returns 409" 409 .error "Your bag total changed. Review the updated total and try again."

REQUEST_ID="$(uuid)"
call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$REQUEST_ID" "$PRICE" ',"outcome":"decline"')"
check "declined payment returns 402 Credit Card Authorization Failed." 402 .error "Credit Card Authorization Failed."

call GET /api/cart "$BUYER_JAR"
check "the cart is kept after a decline" 200 .count 1
call GET "/api/products/$SLUG" "$BUYER_JAR"
check "stock is unchanged after a decline" 200 .product.stock 2
call GET /api/account/orders "$BUYER_JAR"
check "no order is created after a decline" 200 .orders.length 0

call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$REQUEST_ID" "$PRICE" ',"outcome":"approve"')"
check "retrying with an approved payment creates the order" 201
ORDER_ID="$(get .id)"

call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$REQUEST_ID" "$PRICE" ',"outcome":"approve"')"
check "repeating the same requestId returns the same order" 201 .id "$ORDER_ID"

call GET "/api/account/orders/$ORDER_ID" "$BUYER_JAR"
check "GET /api/account/orders/:id returns the order summary" 200 .order.total "$PRICE" .order.items.length 1 ".order.items[0].quantity" 1 .order.payment.last4 4242
call GET /api/account/orders "$BUYER_JAR"
check "the order is in the purchase history" 200 .orders.length 1
call GET /api/cart "$BUYER_JAR"
check "the cart is empty after checkout" 200 .count 0
call GET "/api/products/$SLUG" "$BUYER_JAR"
check "stock went down by 1" 200 .product.stock 1

call GET "/api/account/orders/$ORDER_ID" "$GUEST_JAR"
check "a guest can't read the order" 401
call POST /api/checkout "$ADMIN_JAR" "$(checkout_body "$(uuid)" "$PRICE")"
check "an admin account can't check out" 403

section "Checkout re-checks stock"
call POST /api/cart "$BUYER_JAR" "{\"productId\":\"$PRODUCT_ID\",\"quantity\":1}"
check "buyer adds the last unit to the cart" 201 .count 1
call PATCH "/api/admin/products/$PRODUCT_ID" "$ADMIN_JAR" '{"stock":0}'
check "admin sets stock to 0 before the buyer checks out" 200 .product.stock 0
call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$(uuid)" "$PRICE" ',"outcome":"approve"')"
check "checkout is rejected when stock ran out" 409
call PATCH "/api/admin/products/$PRODUCT_ID" "$ADMIN_JAR" '{"stock":5}'
check "admin restocks to 5" 200 .product.stock 5

# ---------------------------------------------------------------- payment service

section "Payment service"
call POST /api/payments/authorize "$GUEST_JAR" '{"amount":4999,"card":"visa"}'
check "POST /api/payments/authorize requires sign-in" 401
call POST /api/payments/authorize "$BUYER_JAR" '{"amount":4999,"card":"4111111111111111"}'
check "a real card number is rejected" 400
call POST /api/payments/authorize "$BUYER_JAR" '{"amount":0,"card":"visa"}'
check "a zero amount is rejected" 400
call POST /api/payments/authorize "$BUYER_JAR" '{"amount":4999,"card":"visa","testOutcome":"decline"}'
check "a forced decline returns 402" 402 .approved false .decidedBy forced-decline .error "Credit Card Authorization Failed."
call POST /api/payments/authorize "$BUYER_JAR" '{"amount":4999,"card":"mastercard","testOutcome":"approve"}'
check "a forced approval returns 201" 201 .approved true .decidedBy forced-approve

DECLINES=0
for i in 1 2 3; do
  call POST /api/payments/authorize "$BUYER_JAR" '{"amount":4999,"card":"visa"}'
  ID="$(get .authorizationId)"
  if [ $((ID % 3)) -eq 0 ]; then
    DECLINES=$((DECLINES + 1))
    check "request #$ID is a 3rd request, so it is declined" 402 .approved false .decidedBy every-third
  else
    check "request #$ID is approved" 201 .approved true .decidedBy every-third
  fi
done
if [ "$DECLINES" -eq 1 ]; then PASS=$((PASS + 1)); printf '  \033[32mPASS\033[0m exactly 1 of 3 consecutive requests was declined\n'
else FAIL=$((FAIL + 1)); printf '  \033[31mFAIL\033[0m %s of 3 consecutive requests were declined, expected 1\n' "$DECLINES"; fi

section "Checkout with the every-3rd rule"
# Move the counter until the next payment request is a 3rd one.
call POST /api/payments/authorize "$BUYER_JAR" '{"amount":100,"card":"visa"}'
while [ $(( $(get .authorizationId) % 3 )) -ne 2 ]; do
  call POST /api/payments/authorize "$BUYER_JAR" '{"amount":100,"card":"visa"}'
done
call GET /api/cart "$BUYER_JAR"
check "the buyer's cart still holds 1 item" 200 .count 1
REQUEST_ID="$(uuid)"
call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$REQUEST_ID" "$PRICE")"
check "checkout on a 3rd request is declined" 402 .error "Credit Card Authorization Failed."
call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$REQUEST_ID" "$PRICE")"
check "retrying is the next request, so it is approved" 201
call GET "/api/products/$SLUG" "$BUYER_JAR"
check "stock went from 5 to 4" 200 .product.stock 4

# ---------------------------------------------------------------- admin payment reviews

section "Admin payment review (bonus)"
call POST /api/cart "$BUYER_JAR" "{\"productId\":\"$PRODUCT_ID\",\"quantity\":1}"
check "buyer adds an item" 201
call POST /api/checkout "$BUYER_JAR" "$(checkout_body "$(uuid)" "$PRICE" ',"outcome":"decline","allowAdminReview":true')"
check "declined checkout that allows admin review returns 402" 402
call GET /api/admin/payments "$BUYER_JAR"
check "a customer can't list payment reviews" 403
call GET /api/admin/payments "$ADMIN_JAR"
REVIEW_ID="$(get ".attempts.find((a) => a.buyerEmail === '$BUYER_EMAIL').id")"
check "GET /api/admin/payments lists the declined payment as Pending" 200 ".attempts.find((a) => a.buyerEmail === '$BUYER_EMAIL').status" Pending
call POST "/api/admin/payments/$REVIEW_ID/approve" "$BUYER_JAR"
check "a customer can't approve a payment" 403
call POST "/api/admin/payments/$REVIEW_ID/approve" "$ADMIN_JAR"
check "POST /api/admin/payments/:id/approve creates the order" 200
REVIEW_ORDER="$(get .id)"
call POST "/api/admin/payments/$REVIEW_ID/approve" "$ADMIN_JAR"
check "approving twice returns the same order" 200 .id "$REVIEW_ORDER"
call POST "/api/admin/payments/does-not-exist/approve" "$ADMIN_JAR"
check "approving an unknown review returns 404" 404
call GET /api/cart "$BUYER_JAR"
check "the buyer's cart is empty after the admin approval" 200 .count 0

# ---------------------------------------------------------------- cleanup

section "Cleanup"
call DELETE "/api/admin/products/$PRODUCT_ID" "$ADMIN_JAR"
check "admin removes the test product" 200

printf '\n%s passed, %s failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]

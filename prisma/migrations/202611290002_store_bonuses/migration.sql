-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "confirmationSentAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ProductImage" (
    "productId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("productId")
);

-- CreateTable
CREATE TABLE "DeclinedPayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "buyerEmail" TEXT NOT NULL,
    "shipping" JSONB NOT NULL,
    "billing" JSONB NOT NULL,
    "payment" JSONB NOT NULL,
    "total" INTEGER NOT NULL,
    "cartSnapshot" TEXT NOT NULL,
    "orderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedByAdmin" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DeclinedPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeclinedPayment_orderId_key" ON "DeclinedPayment"("orderId");

-- CreateIndex
CREATE INDEX "DeclinedPayment_createdAt_idx" ON "DeclinedPayment"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DeclinedPayment_userId_requestId_key" ON "DeclinedPayment"("userId", "requestId");

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeclinedPayment" ADD CONSTRAINT "DeclinedPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeclinedPayment" ADD CONSTRAINT "DeclinedPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;


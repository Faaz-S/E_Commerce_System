type Answer = { text: string; link?: { label: string; href: string } };

const topics: { match: RegExp; answer: Answer }[] = [
  { match: /declin|reject|authoriz|fail|denied/, answer: { text: "If the demo payment is declined, your bag stays available. You can retry with Approve payment or request an admin review when selecting Decline payment.", link: { label: "Open shopping bag", href: "/cart" } } },
  { match: /order|track|receipt|history|confirm|refund|return/, answer: { text: "Open My account and look under Purchase history. Pick an order to see its items, total, and the shipping and billing details used at checkout.", link: { label: "View my account", href: "/account" } } },
  { match: /checkout|payment|card|pay|shipping|billing|address/, answer: { text: "Sign in to check out. You can use saved shipping and billing details or enter temporary ones. Choose a preset demo card and the test result.", link: { label: "Go to checkout", href: "/checkout" } } },
  { match: /stock|available|inventory|find|search|product|recommend/, answer: { text: "Use the catalogue to search by product name, brand or keyword. Open a product to see its current stock, reviews and related gear.", link: { label: "Browse the catalogue", href: "/catalog" } } },
  { match: /cart|bag|quantity|remove/, answer: { text: "Open the shopping bag to change or remove quantities. Your selections carry over when you sign in.", link: { label: "Open shopping bag", href: "/cart" } } },
  { match: /wishlist|wish list|favorite|favourite|save/, answer: { text: "Sign in and choose Save on a product page. You can view or remove saved items from your wishlist.", link: { label: "Open wishlist", href: "/wishlist" } } },
  { match: /account|sign in|log in|register|profile|password/, answer: { text: "Use the account icon to sign in or register. My account lets you update your contact information and saved checkout details.", link: { label: "Open my account", href: "/account" } } },
];

export function answerQuestion(question: string): Answer {
  const text = question.toLowerCase();
  return topics.find(({ match }) => match.test(text))?.answer
    ?? { text: "Ask me about product stock, your shopping bag, checkout, a declined payment, or purchase history." };
}


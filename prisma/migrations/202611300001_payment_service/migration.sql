-- CreateTable
CREATE TABLE "PaymentAuthorization" (
    "id" SERIAL NOT NULL,
    "amount" INTEGER NOT NULL,
    "cardBrand" TEXT NOT NULL,
    "cardLast4" TEXT NOT NULL,
    "approved" BOOLEAN,
    "decidedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAuthorization_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentAuthorization_createdAt_idx" ON "PaymentAuthorization"("createdAt");

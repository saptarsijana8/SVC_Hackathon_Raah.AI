-- H-3: per-account failed-login counting (keyed by hash of normalised email).
-- CreateTable
CREATE TABLE "LoginFailure" (
  "id" TEXT NOT NULL,
  "emailKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LoginFailure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LoginFailure_emailKey_createdAt_idx" ON "LoginFailure"("emailKey", "createdAt");

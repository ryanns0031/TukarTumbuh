CREATE TABLE "SessionAction" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "action" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SessionAction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SessionAction_userId_sessionId_createdAt_idx"
ON "SessionAction"("userId", "sessionId", "createdAt");

ALTER TABLE "SessionAction" ADD CONSTRAINT "SessionAction_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

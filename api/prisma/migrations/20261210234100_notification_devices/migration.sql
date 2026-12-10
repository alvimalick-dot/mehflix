CREATE TABLE "notification_devices" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_devices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_devices_token_key" ON "notification_devices"("token");
CREATE INDEX "notification_devices_userId_idx" ON "notification_devices"("userId");

ALTER TABLE "notification_devices"
ADD CONSTRAINT "notification_devices_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notification_devices" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "notification_devices" FROM anon, authenticated;
GRANT ALL ON "notification_devices" TO service_role;

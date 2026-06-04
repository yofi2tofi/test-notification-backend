-- CreateTable
CREATE TABLE "DefaultPreference" (
    "id" TEXT NOT NULL,
    "notificationType" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DefaultPreference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DefaultPreference_notificationType_channel_key" ON "DefaultPreference"("notificationType", "channel");

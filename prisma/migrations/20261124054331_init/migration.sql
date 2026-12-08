-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "KondisiItem" AS ENUM ('BARU', 'SEPERTI_BARU', 'BAIK', 'CUKUP_LAYAK');

-- CreateEnum
CREATE TYPE "StatusItem" AS ENUM ('MENUNGGU_MODERASI', 'TERSEDIA', 'DALAM_PROSES', 'BERHASIL_DITUKAR', 'DITOLAK', 'DINONAKTIFKAN');

-- CreateEnum
CREATE TYPE "StatusPengajuan" AS ENUM ('MENUNGGU', 'DITERIMA', 'DITOLAK', 'NEGOSIASI', 'DIJADWALKAN', 'DALAM_PENGIRIMAN', 'MENUNGGU_KONFIRMASI', 'SELESAI', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "MetodePertukaran" AS ENUM ('COD', 'PENGIRIMAN');

-- CreateEnum
CREATE TYPE "TipeTarget" AS ENUM ('USER', 'ITEM');

-- CreateEnum
CREATE TYPE "StatusLaporan" AS ENUM ('MENUNGGU', 'DITINDAKLANJUTI', 'SELESAI', 'DITOLAK');

-- CreateEnum
CREATE TYPE "JenisNotifikasi" AS ENUM ('PENGAJUAN_MASUK', 'PERUBAHAN_STATUS', 'PESAN_BARU');

-- CreateEnum
CREATE TYPE "TingkatWilayah" AS ENUM ('PROVINSI', 'KOTA_KABUPATEN', 'KECAMATAN', 'KELURAHAN');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "userId" TEXT NOT NULL,
    "provinsi" TEXT NOT NULL,
    "kota" TEXT NOT NULL,
    "kecamatan" TEXT NOT NULL,
    "kelurahan" TEXT NOT NULL,
    "nomorKontak" TEXT,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "parentId" TEXT,
    "nama" TEXT NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Region" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "tingkat" "TingkatWilayah" NOT NULL,
    "parentId" TEXT,

    CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KecamatanEdge" (
    "id" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,

    CONSTRAINT "KecamatanEdge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Item" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "kondisi" "KondisiItem" NOT NULL,
    "status" "StatusItem" NOT NULL DEFAULT 'MENUNGGU_MODERASI',
    "kecamatan" TEXT NOT NULL,
    "provinsi" TEXT,
    "kota" TEXT,
    "barangDiinginkan" TEXT NOT NULL,
    "alasanPenolakan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemImage" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "path" TEXT NOT NULL,

    CONSTRAINT "ItemImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExchangeRequest" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "targetItemId" TEXT NOT NULL,
    "status" "StatusPengajuan" NOT NULL DEFAULT 'MENUNGGU',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExchangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExchangeDetail" (
    "id" TEXT NOT NULL,
    "exchangeRequestId" TEXT NOT NULL,
    "offeredItemId" TEXT NOT NULL,
    "catatan" TEXT,

    CONSTRAINT "ExchangeDetail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "exchangeRequestId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExchangeDelivery" (
    "id" TEXT NOT NULL,
    "exchangeRequestId" TEXT NOT NULL,
    "metode" "MetodePertukaran" NOT NULL,
    "pilihanPemohon" "MetodePertukaran",
    "pilihanPemilik" "MetodePertukaran",
    "lokasiCod" TEXT,
    "tanggalCod" TIMESTAMP(3),
    "waktuCod" TEXT,
    "alamatTujuan" TEXT,
    "ekspedisi" TEXT,
    "nomorResi" TEXT,
    "ongkirDisepakati" INTEGER,
    "buktiPengirimanPath" TEXT,

    CONSTRAINT "ExchangeDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExchangeConfirmation" (
    "id" TEXT NOT NULL,
    "exchangeRequestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dikonfirmasiPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExchangeConfirmation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "exchangeRequestId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "revieweeId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "ulasan" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "pelaporId" TEXT NOT NULL,
    "targetType" "TipeTarget" NOT NULL,
    "targetId" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "status" "StatusLaporan" NOT NULL DEFAULT 'MENUNGGU',
    "catatanAdmin" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jenis" "JenisNotifikasi" NOT NULL,
    "isi" TEXT NOT NULL,
    "sudahDibaca" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminLog" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "aksi" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_aktif_idx" ON "User"("role", "aktif");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE INDEX "UserProfile_provinsi_kota_kecamatan_idx" ON "UserProfile"("provinsi", "kota", "kecamatan");

-- CreateIndex
CREATE INDEX "Category_parentId_idx" ON "Category"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_parentId_nama_key" ON "Category"("parentId", "nama");

-- CreateIndex
CREATE INDEX "Region_parentId_tingkat_idx" ON "Region"("parentId", "tingkat");

-- CreateIndex
CREATE UNIQUE INDEX "Region_parentId_nama_tingkat_key" ON "Region"("parentId", "nama", "tingkat");

-- CreateIndex
CREATE INDEX "KecamatanEdge_fromId_idx" ON "KecamatanEdge"("fromId");

-- CreateIndex
CREATE UNIQUE INDEX "KecamatanEdge_fromId_toId_key" ON "KecamatanEdge"("fromId", "toId");

-- CreateIndex
CREATE INDEX "Item_status_createdAt_idx" ON "Item"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Item_categoryId_kondisi_status_idx" ON "Item"("categoryId", "kondisi", "status");

-- CreateIndex
CREATE INDEX "Item_kecamatan_status_idx" ON "Item"("kecamatan", "status");

-- CreateIndex
CREATE INDEX "Item_userId_status_idx" ON "Item"("userId", "status");

-- CreateIndex
CREATE INDEX "ItemImage_itemId_idx" ON "ItemImage"("itemId");

-- CreateIndex
CREATE INDEX "ExchangeRequest_requesterId_status_createdAt_idx" ON "ExchangeRequest"("requesterId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ExchangeRequest_ownerId_status_createdAt_idx" ON "ExchangeRequest"("ownerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ExchangeRequest_targetItemId_status_idx" ON "ExchangeRequest"("targetItemId", "status");

-- CreateIndex
CREATE INDEX "ExchangeDetail_offeredItemId_idx" ON "ExchangeDetail"("offeredItemId");

-- CreateIndex
CREATE UNIQUE INDEX "ExchangeDetail_exchangeRequestId_offeredItemId_key" ON "ExchangeDetail"("exchangeRequestId", "offeredItemId");

-- CreateIndex
CREATE INDEX "Message_exchangeRequestId_createdAt_idx" ON "Message"("exchangeRequestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExchangeDelivery_exchangeRequestId_key" ON "ExchangeDelivery"("exchangeRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "ExchangeConfirmation_exchangeRequestId_userId_key" ON "ExchangeConfirmation"("exchangeRequestId", "userId");

-- CreateIndex
CREATE INDEX "Review_revieweeId_createdAt_idx" ON "Review"("revieweeId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Review_exchangeRequestId_reviewerId_key" ON "Review"("exchangeRequestId", "reviewerId");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Report_targetType_targetId_idx" ON "Report"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "Notification_userId_sudahDibaca_createdAt_idx" ON "Notification"("userId", "sudahDibaca", "createdAt");

-- CreateIndex
CREATE INDEX "AdminLog_adminId_createdAt_idx" ON "AdminLog"("adminId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminLog_createdAt_idx" ON "AdminLog"("createdAt");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Region" ADD CONSTRAINT "Region_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Region"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KecamatanEdge" ADD CONSTRAINT "KecamatanEdge_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "Region"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KecamatanEdge" ADD CONSTRAINT "KecamatanEdge_toId_fkey" FOREIGN KEY ("toId") REFERENCES "Region"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemImage" ADD CONSTRAINT "ItemImage_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeRequest" ADD CONSTRAINT "ExchangeRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeRequest" ADD CONSTRAINT "ExchangeRequest_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeRequest" ADD CONSTRAINT "ExchangeRequest_targetItemId_fkey" FOREIGN KEY ("targetItemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeDetail" ADD CONSTRAINT "ExchangeDetail_exchangeRequestId_fkey" FOREIGN KEY ("exchangeRequestId") REFERENCES "ExchangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeDetail" ADD CONSTRAINT "ExchangeDetail_offeredItemId_fkey" FOREIGN KEY ("offeredItemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_exchangeRequestId_fkey" FOREIGN KEY ("exchangeRequestId") REFERENCES "ExchangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeDelivery" ADD CONSTRAINT "ExchangeDelivery_exchangeRequestId_fkey" FOREIGN KEY ("exchangeRequestId") REFERENCES "ExchangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeConfirmation" ADD CONSTRAINT "ExchangeConfirmation_exchangeRequestId_fkey" FOREIGN KEY ("exchangeRequestId") REFERENCES "ExchangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExchangeConfirmation" ADD CONSTRAINT "ExchangeConfirmation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_exchangeRequestId_fkey" FOREIGN KEY ("exchangeRequestId") REFERENCES "ExchangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_revieweeId_fkey" FOREIGN KEY ("revieweeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_pelaporId_fkey" FOREIGN KEY ("pelaporId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminLog" ADD CONSTRAINT "AdminLog_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

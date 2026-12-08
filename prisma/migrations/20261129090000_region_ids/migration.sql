ALTER TABLE "UserProfile" ADD COLUMN "kecamatanId" TEXT;
ALTER TABLE "Item" ADD COLUMN "kecamatanId" TEXT;

CREATE INDEX "UserProfile_kecamatanId_idx" ON "UserProfile"("kecamatanId");
CREATE INDEX "Item_kecamatanId_status_idx" ON "Item"("kecamatanId", "status");

ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_kecamatanId_fkey"
  FOREIGN KEY ("kecamatanId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Item" ADD CONSTRAINT "Item_kecamatanId_fkey"
  FOREIGN KEY ("kecamatanId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

WITH candidates AS (
  SELECT p."userId", MIN(d."id") AS "regionId", COUNT(*) AS matches
  FROM "UserProfile" p
  JOIN "Region" c ON c."nama" = p."kota" AND c."tingkat" = 'KOTA_KABUPATEN'
  JOIN "Region" v ON v."id" = c."parentId" AND v."nama" = p."provinsi" AND v."tingkat" = 'PROVINSI'
  JOIN "Region" d ON d."parentId" = c."id" AND d."nama" = p."kecamatan" AND d."tingkat" = 'KECAMATAN'
  GROUP BY p."userId"
  HAVING COUNT(*) = 1
)
UPDATE "UserProfile" p SET "kecamatanId" = c."regionId"
FROM candidates c WHERE c."userId" = p."userId";

WITH candidates AS (
  SELECT i."id", MIN(d."id") AS "regionId", COUNT(*) AS matches
  FROM "Item" i
  JOIN "Region" c ON c."nama" = i."kota" AND c."tingkat" = 'KOTA_KABUPATEN'
  JOIN "Region" v ON v."id" = c."parentId" AND v."nama" = i."provinsi" AND v."tingkat" = 'PROVINSI'
  JOIN "Region" d ON d."parentId" = c."id" AND d."nama" = i."kecamatan" AND d."tingkat" = 'KECAMATAN'
  GROUP BY i."id"
  HAVING COUNT(*) = 1
)
UPDATE "Item" i SET "kecamatanId" = c."regionId"
FROM candidates c WHERE c."id" = i."id";

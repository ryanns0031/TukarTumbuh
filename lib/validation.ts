import { z } from "zod";

export const idSchema = z.string().min(1).max(80);
export const registerSchema = z.object({
  nama: z.string().trim().min(2).max(80),
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(100),
});
export const loginSchema = z.object({ email: z.email().transform((value) => value.toLowerCase()), password: z.string().min(1).max(100) });
export const itemSchema = z.object({
  nama: z.string().trim().min(3).max(100), categoryId: idSchema,
  deskripsi: z.string().trim().min(20).max(3000), kondisi: z.enum(["BARU", "SEPERTI_BARU", "BAIK", "CUKUP_LAYAK"]),
  nilaiGuna: z.preprocess((value) => (value === "" || value === undefined || value === null ? undefined : Number(value)), z.number().int().min(1).max(5).optional()),
  kecamatan: z.string().trim().min(2).max(80), provinsi: z.string().trim().min(2).max(80).optional(),
  kota: z.string().trim().min(2).max(80).optional(), kecamatanId: z.preprocess((value) => value === "" ? null : value, z.string().min(1).nullable().optional()), barangDiinginkan: z.string().trim().min(3).max(300),
  menyetujuiKetentuan: z.preprocess((value) => value === true || value === "true", z.literal(true)),
});
export const reviewSchema = z.object({ exchangeRequestId: idSchema, revieweeId: idSchema, rating: z.number().int().min(1).max(5), ulasan: z.string().trim().min(5).max(1000) });
export const reportSchema = z.object({ targetType: z.enum(["USER", "ITEM"]), targetId: idSchema, alasan: z.string().trim().min(10).max(1500) });

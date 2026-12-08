import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/app/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { tukartumbuhPrisma?: PrismaClient };

export function db(): PrismaClient {
  if (!globalForPrisma.tukartumbuhPrisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL belum diatur. Salin .env.example ke .env.local.");
    globalForPrisma.tukartumbuhPrisma = new PrismaClient({
      adapter: new PrismaNeon({ connectionString }),
    });
  }
  return globalForPrisma.tukartumbuhPrisma;
}

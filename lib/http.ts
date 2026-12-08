import { NextResponse } from "next/server";
import { ZodError, type ZodSchema } from "zod";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function validate<T>(schema: ZodSchema<T>, input: unknown): { data: T } | { response: NextResponse } {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { data: parsed.data };
  return { response: NextResponse.json({ error: "Data yang dikirim belum valid.", details: parsed.error.flatten() }, { status: 422 }) };
}

export function errorResponse(error: unknown) {
  if (error instanceof ZodError) return jsonError("Data yang dikirim belum valid.", 422);
  console.error("Kesalahan permintaan", error instanceof Error ? error.name : "UnknownError");
  return jsonError("Terjadi kendala saat memproses permintaan.", 500);
}

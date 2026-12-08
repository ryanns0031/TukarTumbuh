import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { del as deleteBlob, get as getBlob, put as putBlob } from "@vercel/blob";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS: Record<string, string> = { jpg: ".jpg", jpeg: ".jpg", png: ".png", webp: ".webp", pdf: ".pdf", zip: ".docx" };
const CONTENT_TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf", zip: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };

export class UploadStorageError extends Error {
  constructor(message: string) { super(message); this.name = "UploadStorageError"; }
}

function hash(value: string | Buffer) { return createHash("sha256").update(value).digest("hex"); }
function hmac(key: Buffer | string, value: string) { return createHmac("sha256", key).update(value).digest(); }
function s3Config() {
  const { AWS_ENDPOINT_URL_S3: endpoint, AWS_ACCESS_KEY_ID: accessKey, AWS_SECRET_ACCESS_KEY: secretKey, AWS_BUCKET_NAME: bucket } = process.env;
  if (!endpoint || !accessKey || !secretKey || !bucket) return null;
  return { endpoint: endpoint.replace(/\/$/, ""), accessKey, secretKey, bucket, region: process.env.AWS_REGION || "auto" };
}
function blobStorageAvailable() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL && process.env.BLOB_STORE_ID));
}
function signedRequest(method: "PUT" | "GET" | "DELETE", key: string, body?: Buffer, contentType?: string) {
  const config = s3Config();
  if (!config) throw new Error("Penyimpanan berkas belum dikonfigurasi.");
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  const url = new URL(`${config.endpoint}/${encodeURIComponent(config.bucket)}/${encodedKey}`);
  const amzDate = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = hash(body ?? Buffer.alloc(0));
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders = [`host:${url.host}`, `x-amz-content-sha256:${payloadHash}`, `x-amz-date:${amzDate}`].join("\n");
  const canonicalRequest = [method, url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${date}/${config.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, hash(canonicalRequest)].join("\n");
  const dateKey = hmac(`AWS4${config.secretKey}`, date);
  const regionKey = hmac(dateKey, config.region);
  const serviceKey = hmac(regionKey, "s3");
  const signingKey = hmac(serviceKey, "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  const headers = new Headers({ "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` });
  if (contentType) headers.set("content-type", contentType);
  return { url, headers, body };
}

async function storeFile(key: string, buffer: Buffer, contentType: string) {
  if (blobStorageAvailable()) {
    try { await putBlob(key, buffer, { access: "private", contentType, addRandomSuffix: false }); }
    catch { throw new UploadStorageError("Penyimpanan Vercel Blob gagal. Periksa koneksi Blob Store pada proyek Vercel."); }
    return;
  }
  if (s3Config()) {
    try {
      const signed = signedRequest("PUT", key, buffer, contentType);
      const response = await fetch(signed.url, { method: "PUT", headers: signed.headers, body: new Blob([new Uint8Array(buffer)]) });
      if (!response.ok) throw new Error("S3 PUT failed");
    } catch { throw new UploadStorageError("Penyimpanan S3 tidak dapat menyimpan berkas. Periksa konfigurasi object storage."); }
    return;
  }
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
    throw new UploadStorageError("Penyimpanan foto belum dikonfigurasi. Hubungkan Vercel Blob Storage ke proyek atau isi konfigurasi S3.");
  }
  const directory = path.join(process.cwd(), "storage", "uploads");
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, path.basename(key)), buffer, { flag: "wx", mode: 0o600 });
  } catch { throw new UploadStorageError("Foto tidak dapat disimpan di penyimpanan lokal."); }
}

export async function saveUpload(file: File, mode: "image" | "proof") {
  if (file.size < 1 || file.size > MAX_UPLOAD_BYTES) throw new Error("Ukuran berkas maksimal 10 MB.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = await fileTypeFromBuffer(buffer);
  const mime = file.type.toLowerCase();
  const extension = detected?.ext ?? "";
  const isImage = ["image/jpeg", "image/png", "image/webp"].includes(mime) && ["jpg", "jpeg", "png", "webp"].includes(extension);
  const isPdf = mode === "proof" && mime === "application/pdf" && extension === "pdf";
  const isDocx = mode === "proof" && mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && extension === "zip";
  if (!isImage && !isPdf && !isDocx) throw new Error("Tipe berkas tidak didukung atau tidak sesuai dengan isinya.");
  const fileName = `${randomUUID()}${isDocx ? ".docx" : ALLOWED_EXTENSIONS[extension]}`;
  await storeFile(`uploads/${fileName}`, buffer, CONTENT_TYPES[extension]);
  return `/api/uploads/${fileName}`;
}

export async function readUpload(fileName: string) {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp|pdf|docx)$/.test(fileName)) throw new Error("Nama berkas tidak valid.");
  const key = `uploads/${fileName}`;
  if (blobStorageAvailable()) {
    try {
      const result = await getBlob(key, { access: "private" });
      if (!result || result.statusCode !== 200) throw new Error("Blob not found");
      return { buffer: Buffer.from(await new Response(result.stream).arrayBuffer()), contentType: result.blob.contentType };
    } catch { throw new Error("Berkas tidak ditemukan."); }
  }
  if (s3Config()) {
    const signed = signedRequest("GET", key);
    const response = await fetch(signed.url, { headers: signed.headers, cache: "no-store" });
    if (!response.ok) throw new Error("Berkas tidak ditemukan.");
    const extension = fileName.split(".").pop() ?? "";
    return { buffer: Buffer.from(await response.arrayBuffer()), contentType: CONTENT_TYPES[extension === "docx" ? "zip" : extension] ?? "application/octet-stream" };
  }
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") throw new Error("Penyimpanan cloud belum dikonfigurasi.");
  const buffer = await readFile(path.join(process.cwd(), "storage", "uploads", fileName));
  const type = await fileTypeFromBuffer(buffer);
  return { buffer, contentType: type?.mime ?? "application/octet-stream" };
}

export async function deleteUpload(uploadPath: string) {
  const fileName = uploadPath.split("/").pop() ?? "";
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp|pdf|docx)$/.test(fileName)) return;
  const key = `uploads/${fileName}`;
  if (blobStorageAvailable()) {
    await deleteBlob(key).catch(() => { throw new UploadStorageError("Berkas lama tidak dapat dihapus dari Vercel Blob."); });
    return;
  }
  if (s3Config()) {
    const signed = signedRequest("DELETE", key);
    const response = await fetch(signed.url, { method: "DELETE", headers: signed.headers });
    if (!response.ok && response.status !== 404) throw new Error("Berkas lama tidak dapat dihapus dari object storage.");
    return;
  }
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") throw new UploadStorageError("Penyimpanan cloud belum dikonfigurasi.");
  await unlink(path.join(process.cwd(), "storage", "uploads", fileName)).catch((error: NodeJS.ErrnoException) => { if (error.code !== "ENOENT") throw error; });
}

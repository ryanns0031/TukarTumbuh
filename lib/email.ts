export function emailIsConfigured() {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export async function sendPasswordResetEmail(to: string, nama: string, url: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("EMAIL_NOT_CONFIGURED");
  const safeName = escapeHtml(nama);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Atur ulang kata sandi TUKARTUMBUH",
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#2b2622"><p>Halo ${safeName},</p><p>Kami menerima permintaan untuk mengatur ulang kata sandi akun TUKARTUMBUH Anda.</p><p><a href="${url}" style="display:inline-block;padding:12px 18px;background:#2f5d4a;color:white;text-decoration:none">Atur ulang kata sandi</a></p><p>Tautan ini berlaku selama satu jam dan hanya bisa digunakan sekali. Jika Anda tidak meminta perubahan ini, abaikan email ini.</p></div>`,
      text: `Halo ${nama}, buka tautan berikut untuk mengatur ulang kata sandi TUKARTUMBUH. Tautan berlaku satu jam: ${url}. Jika Anda tidak meminta perubahan ini, abaikan email ini.`,
    }),
  });
  if (!response.ok) throw new Error("EMAIL_SEND_FAILED");
}

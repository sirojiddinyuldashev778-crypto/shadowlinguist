const FROM = 'Shadowlinguist <kod@shadowlinguist.uz>';

const html = (code, minutes) => `<!doctype html>
<html lang="uz"><body style="margin:0;padding:32px 16px;background:#f4f1ea;font-family:Arial,sans-serif;color:#16233f">
<div style="max-width:440px;margin:0 auto;padding:32px;background:#ffffff;border-radius:12px">
<p style="margin:0 0 20px;font-size:18px;font-weight:bold">Shadowlinguist</p>
<p style="margin:0;font-size:16px">Saytga kirish kodingiz:</p>
<p style="margin:16px 0;font-size:40px;font-weight:bold;letter-spacing:10px;color:#0d6f78">${code}</p>
<p style="margin:0 0 12px;font-size:15px">Kod ${minutes} daqiqa ishlaydi. Uni hech kimga aytmang.</p>
<p style="margin:0;font-size:14px;color:#5b6478">Kodni siz so‘ramagan bo‘lsangiz, bu xatga e’tibor bermang.</p>
</div></body></html>`;

/** Sends codes through Resend. Returns null without a key. */
export const createSendCode = (apiKey, request = fetch) => apiKey ? async (to, code, minutes) => {
  const response = await request('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      subject: `Shadowlinguist kodi: ${code}`,
      text: `Saytga kirish kodingiz: ${code}\n\nKod ${minutes} daqiqa ishlaydi. Uni hech kimga aytmang.\nKodni siz so‘ramagan bo‘lsangiz, bu xatga e’tibor bermang.`,
      html: html(code, minutes),
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Resend answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
} : null;

const FROM = 'Shadowlinguist <kod@shadowlinguist.uz>';

const TEXTS = {
  uz: {
    subject: 'Shadowlinguist kodi',
    code: 'Saytga kirish kodingiz',
    note: (minutes) => `Kod ${minutes} daqiqa ishlaydi. Uni hech kimga aytmang.`,
    ignore: 'Kodni siz so‘ramagan bo‘lsangiz, bu xatga e’tibor bermang.',
  },
  ru: {
    subject: 'Код Shadowlinguist',
    code: 'Ваш код для входа на сайт',
    note: (minutes) => `Код действует ${minutes} минут. Никому его не сообщайте.`,
    ignore: 'Если вы не запрашивали код, не обращайте внимания на это письмо.',
  },
  en: {
    subject: 'Shadowlinguist code',
    code: 'Your code for the site',
    note: (minutes) => `The code works for ${minutes} minutes. Do not share it with anyone.`,
    ignore: 'If you did not ask for a code, ignore this email.',
  },
};

const html = (code, minutes, lang, words) => `<!doctype html>
<html lang="${lang}"><body style="margin:0;padding:32px 16px;background:#f4f1ea;font-family:Arial,sans-serif;color:#16233f">
<div style="max-width:440px;margin:0 auto;padding:32px;background:#ffffff;border-radius:12px">
<p style="margin:0 0 20px;font-size:18px;font-weight:bold">Shadowlinguist</p>
<p style="margin:0;font-size:16px">${words.code}:</p>
<p style="margin:16px 0;font-size:40px;font-weight:bold;letter-spacing:10px;color:#0d6f78">${code}</p>
<p style="margin:0 0 12px;font-size:15px">${words.note(minutes)}</p>
<p style="margin:0;font-size:14px;color:#5b6478">${words.ignore}</p>
</div></body></html>`;

/** Sends codes through Resend. Returns null without a key. */
export const createSendCode = (apiKey, request = fetch) => apiKey ? async (to, code, minutes, lang = 'uz') => {
  const words = TEXTS[lang];
  const response = await request('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      subject: `${words.subject}: ${code}`,
      text: `${words.code}: ${code}\n\n${words.note(minutes)}\n${words.ignore}`,
      html: html(code, minutes, lang, words),
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Resend answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
} : null;

import pg from 'pg';
import { handleStudyRequest } from '../server/studyApi.js';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
db.on('error', (error) => console.error('Idle database connection failed:', error.message));

// Optional: without both variables, registrations are only saved to the database.
const notify = async (text) => {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId } = process.env;
  if (!token || !chatId) return;
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Telegram answered ${response.status}`);
};

export const POST = (request) => handleStudyRequest({ db, notify }, request);

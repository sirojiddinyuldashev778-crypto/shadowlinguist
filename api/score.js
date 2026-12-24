import { createAzureSpeech } from '../server/azureSpeech.js';
import { db } from '../server/db.js';
import { handleScoreRequest } from '../server/scoreApi.js';

const assess = createAzureSpeech({ key: process.env.AZURE_SPEECH_KEY, region: process.env.AZURE_SPEECH_REGION });
// The free tier includes 5 hours a month; stop a little earlier.
const monthlySeconds = Number(process.env.AZURE_SPEECH_MONTHLY_SECONDS) || 4.5 * 3600;

export const POST = (request) => handleScoreRequest({ db, assess, monthlySeconds }, request);

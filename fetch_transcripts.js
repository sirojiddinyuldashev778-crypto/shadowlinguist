import { YoutubeTranscript } from 'youtube-transcript';

const ids = [
  'nxmpirLfvIU',
  'eJgv2h-fp70',
  'XsaElzZeXbA',
  'CMLhTjxaUeQ',
  'cz90DiAoo4E'
];

async function run() {
  for (const id of ids) {
    try {
      const transcript = await YoutubeTranscript.fetchTranscript(id);
      let text = '';
      for (const t of transcript) {
        if (t.offset < 60000) { // first 60 seconds
          text += t.text + ' ';
        }
      }
      console.log(`\n--- ID: ${id} ---`);
      console.log(text.replace(/&amp;/g, '&').replace(/&#39;/g, "'"));
    } catch (e) {
      console.log(`Failed for ${id}:`, e.message);
    }
  }
}
run();

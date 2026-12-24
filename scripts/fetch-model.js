// Downloads the speech model (62 MB) into server/model. Runs before every build; files that are already right are kept.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const FROM = 'https://huggingface.co/spaces/kimitonatsu/pronunciada/resolve/72972cb12db1f08c947906f96cade9fca1afb680/models/';
const FILES = {
  'model.onnx': 'b1daf6225cd93a792c7ea2b7159eb8fed11945a38a0af4deaabea06884228308',
  'pronunciada-en.bin': '06974b2e2d5bee60c047f6360fe2d5c4368c9d0f8a9111425839dffd695cd283',
};
const folder = new URL('../server/model/', import.meta.url);
const matches = (bytes, hash) => createHash('sha256').update(bytes).digest('hex') === hash;

await mkdir(folder, { recursive: true });
for (const [name, hash] of Object.entries(FILES)) {
  const file = new URL(name, folder);
  const existing = await readFile(file).catch(() => null);
  if (existing && matches(existing, hash)) continue;
  const response = await fetch(FROM + name);
  if (!response.ok) throw new Error(`${name}: the download answered ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!matches(bytes, hash)) throw new Error(`${name}: the file is not the expected one`);
  await writeFile(file, bytes);
  console.log(`${name}: ${bytes.length} bytes`);
}

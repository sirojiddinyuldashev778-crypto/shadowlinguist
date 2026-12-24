import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { LANGS, TEXTS } from '../src/i18n/texts.js';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();

test('every text exists in every language, with the same placeholders', () => {
  for (const [key, versions] of Object.entries(TEXTS)) {
    assert.equal(versions.length, LANGS.length, key);
    for (const text of versions) {
      assert.ok(text.trim(), key);
      assert.equal(placeholders(text), placeholders(versions[0]), key);
    }
  }
});

test('the pages use texts that exist, and show the Uzbek ones before the script runs', async () => {
  for (const page of ['index.html', 'ustoz.html', 'tekshir.html']) {
    const html = await read(page);
    for (const [, key, text] of html.matchAll(/data-t="([^"]+)"[^>]*>([^<]*)</g)) assert.equal(text.trim(), TEXTS[key]?.[0].trim(), key);
    for (const [, key] of html.matchAll(/data-label="([^":]+)/g)) assert.ok(TEXTS[key], key);
  }
});

test('the scripts ask only for texts that exist', async () => {
  for (const folder of ['src/site/', 'src/pages/', 'src/i18n/']) {
    for (const file of (await readdir(new URL(`../${folder}`, import.meta.url))).filter((name) => name.endsWith('.js'))) {
      const code = await read(folder + file);
      const used = [
        ...code.matchAll(/\bt\('([^']+)'/g), ...code.matchAll(/\b(?:say|status|line)\([^\n]*?, '([a-z][\w.-]*)'/g),
        ...code.matchAll(/'((?:p|chk|cert|res|path|k|x|r|l|n|w|save|score|code)\.[\w-]+)'/g),
      ];
      for (const [, key] of used) assert.ok(TEXTS[key], `${file}: ${key}`);
    }
  }
});

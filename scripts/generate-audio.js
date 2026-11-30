import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUTPUT = path.join(ROOT, 'client', 'assets', 'audio', 'listening');
fs.mkdirSync(OUTPUT, { recursive: true });

const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'prisma', 'content', 'listening.json'), 'utf8'));

function splitText(text, max = 180) {
  const sentences = String(text).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]?/g) || [String(text)];
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    const piece = sentence.trim();
    if (!piece) continue;
    if (piece.length > max) {
      const words = piece.split(' ');
      for (const word of words) {
        if ((current + ' ' + word).trim().length > max) {
          if (current) chunks.push(current.trim());
          current = word;
        } else {
          current = `${current} ${word}`.trim();
        }
      }
    } else if ((current + ' ' + piece).trim().length > max) {
      if (current) chunks.push(current.trim());
      current = piece;
    } else {
      current = `${current} ${piece}`.trim();
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}

async function tts(text) {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(text)}`;
  const response = await fetch(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      referer: 'https://translate.google.com/',
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 1000) throw new Error('too small response');
  return buffer;
}

async function main() {
  let done = 0;
  for (const item of items) {
    const chunks = splitText(item.transcript);
    const buffers = [];
    try {
      for (const chunk of chunks) {
        buffers.push(await tts(chunk));
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      const result = Buffer.concat(buffers);
      fs.writeFileSync(path.join(OUTPUT, `${item.slug}.mp3`), result);
      done += 1;
      console.log(`[${done}/${items.length}] ${item.slug}: ${chunks.length} chunks, ${result.length} bytes`);
    } catch (error) {
      console.error(`Failed ${item.slug}: ${error.message}`);
    }
  }
  console.log(`Generated ${done}/${items.length} audio files in ${OUTPUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

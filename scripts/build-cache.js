import fs from 'fs';
import readline from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const INPUT_FILE = path.join(DATA_DIR, 'chive-1.3-mc90.txt');
const VECTORS_OUT = path.join(DATA_DIR, 'vectors.f32');
const VOCAB_OUT = path.join(DATA_DIR, 'vocab.json');
const META_OUT = path.join(DATA_DIR, 'meta.json');

async function main() {
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`入力ファイルが見つかりません: ${INPUT_FILE}`);
    console.error('先に "npm run download-model" を実行してください。');
    process.exit(1);
  }

  const rl = readline.createInterface({
    input: fs.createReadStream(INPUT_FILE, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let dim = 0;
  let headerVocabSize = 0;
  let vectors = null;
  const vocab = [];
  let row = 0;
  let isHeader = true;

  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      const [vs, d] = line.trim().split(/\s+/);
      headerVocabSize = parseInt(vs, 10);
      dim = parseInt(d, 10);
      vectors = new Float32Array(headerVocabSize * dim);
      console.log(`vocab=${headerVocabSize} dim=${dim} -> allocating ${(vectors.byteLength / 1024 / 1024).toFixed(1)} MB`);
      continue;
    }
    if (line.length === 0) continue;

    const spaceIdx = line.indexOf(' ');
    const word = line.slice(0, spaceIdx);
    const parts = line.slice(spaceIdx + 1).split(' ');

    const base = row * dim;
    for (let i = 0; i < dim; i++) {
      vectors[base + i] = parseFloat(parts[i]);
    }
    vocab.push(word);
    row++;
    if (row % 50000 === 0) console.log(`  ...${row}/${headerVocabSize}`);
  }

  const vocabSize = row;
  if (vocabSize !== headerVocabSize) {
    console.warn(`警告: ヘッダーの語彙数(${headerVocabSize})と実際の行数(${vocabSize})が一致しません。`);
  }

  console.log(`解析完了: ${vocabSize}語。キャッシュファイルを書き出します...`);
  const finalVectors = vectors.subarray(0, vocabSize * dim);
  fs.writeFileSync(VECTORS_OUT, Buffer.from(finalVectors.buffer, finalVectors.byteOffset, finalVectors.byteLength));
  fs.writeFileSync(VOCAB_OUT, JSON.stringify(vocab));
  fs.writeFileSync(META_OUT, JSON.stringify({ vocabSize, dim }));
  console.log('完了。');
}

main();

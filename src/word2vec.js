import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PCA } from 'ml-pca';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

let vocab = [];
let wordToIndex = new Map();
let vectors = null;
let normVectors = null;
let dim = 0;
let vocabSize = 0;

export function load() {
  const meta = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'meta.json'), 'utf8'));
  vocab = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'vocab.json'), 'utf8'));
  dim = meta.dim;
  vocabSize = meta.vocabSize;

  const buf = fs.readFileSync(path.join(DATA_DIR, 'vectors.f32'));
  vectors = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);

  wordToIndex = new Map();
  for (let i = 0; i < vocab.length; i++) wordToIndex.set(vocab[i], i);

  normVectors = new Float32Array(vectors.length);
  for (let i = 0; i < vocabSize; i++) {
    const base = i * dim;
    let normSq = 0;
    for (let j = 0; j < dim; j++) normSq += vectors[base + j] * vectors[base + j];
    const norm = Math.sqrt(normSq) || 1;
    for (let j = 0; j < dim; j++) normVectors[base + j] = vectors[base + j] / norm;
  }

  console.log(`word2vec loaded: ${vocabSize} words, dim=${dim}`);
}

export function isReady() {
  return vectors !== null;
}

export function getStats() {
  return { vocabSize, dim };
}

export function hasWord(word) {
  return wordToIndex.has(word);
}

export function search(prefix, limit = 10) {
  const results = [];
  if (!prefix) return results;
  for (const w of vocab) {
    if (w.startsWith(prefix)) {
      results.push(w);
      if (results.length >= limit) break;
    }
  }
  return results;
}

function topNFromVector(queryVec, excludeIndices, topn) {
  const heap = [];
  for (let i = 0; i < vocabSize; i++) {
    if (excludeIndices.has(i)) continue;
    const base = i * dim;
    let dot = 0;
    for (let j = 0; j < dim; j++) dot += queryVec[j] * normVectors[base + j];

    if (heap.length < topn) {
      heap.push([dot, i]);
      if (heap.length === topn) heap.sort((a, b) => a[0] - b[0]);
    } else if (dot > heap[0][0]) {
      heap[0] = [dot, i];
      heap.sort((a, b) => a[0] - b[0]);
    }
  }
  heap.sort((a, b) => b[0] - a[0]);
  return heap.map(([score, i]) => ({ word: vocab[i], score }));
}

export function mostSimilar(word, topn = 10) {
  const idx = wordToIndex.get(word);
  if (idx === undefined) return { error: `語彙に存在しません: ${word}` };
  const vec = normVectors.subarray(idx * dim, idx * dim + dim);
  return { results: topNFromVector(vec, new Set([idx]), topn) };
}

export function similarity(word1, word2) {
  const idx1 = wordToIndex.get(word1);
  const idx2 = wordToIndex.get(word2);
  if (idx1 === undefined) return { error: `語彙に存在しません: ${word1}` };
  if (idx2 === undefined) return { error: `語彙に存在しません: ${word2}` };
  const v1 = normVectors.subarray(idx1 * dim, idx1 * dim + dim);
  const v2 = normVectors.subarray(idx2 * dim, idx2 * dim + dim);
  let dot = 0;
  for (let j = 0; j < dim; j++) dot += v1[j] * v2[j];
  return { score: dot };
}

export function analogy(positive, negative, topn = 10) {
  const combined = new Float32Array(dim);
  const usedIndices = new Set();

  for (const w of positive) {
    const idx = wordToIndex.get(w);
    if (idx === undefined) return { error: `語彙に存在しません: ${w}` };
    usedIndices.add(idx);
    const base = idx * dim;
    for (let j = 0; j < dim; j++) combined[j] += normVectors[base + j];
  }
  for (const w of negative) {
    const idx = wordToIndex.get(w);
    if (idx === undefined) return { error: `語彙に存在しません: ${w}` };
    usedIndices.add(idx);
    const base = idx * dim;
    for (let j = 0; j < dim; j++) combined[j] -= normVectors[base + j];
  }

  let normSq = 0;
  for (let j = 0; j < dim; j++) normSq += combined[j] * combined[j];
  const norm = Math.sqrt(normSq) || 1;
  for (let j = 0; j < dim; j++) combined[j] /= norm;

  return { results: topNFromVector(combined, usedIndices, topn) };
}

export function vectors2d(words) {
  const valid = words.filter((w) => wordToIndex.has(w));
  const invalid = words.filter((w) => !wordToIndex.has(w));
  if (valid.length < 3) {
    return { error: '語彙に存在する単語を3つ以上指定してください', invalid };
  }

  const matrix = valid.map((w) => {
    const idx = wordToIndex.get(w);
    return Array.from(vectors.subarray(idx * dim, idx * dim + dim));
  });

  const pca = new PCA(matrix, { center: true, scale: false });
  const projected = pca.predict(matrix, { nComponents: 2 }).to2DArray();

  return {
    points: valid.map((w, i) => ({ word: w, x: projected[i][0], y: projected[i][1] })),
    invalid,
  };
}

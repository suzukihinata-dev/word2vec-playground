import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import * as w2v from './word2vec.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/stats', (_req, res) => {
  res.json(w2v.getStats());
});

app.get('/api/search', (req, res) => {
  const { q, limit } = req.query;
  res.json({ results: w2v.search(q || '', limit ? parseInt(limit, 10) : 10) });
});

app.get('/api/similar', (req, res) => {
  const { word, topn } = req.query;
  if (!word) return res.status(400).json({ error: 'word パラメータが必要です' });
  const result = w2v.mostSimilar(word, topn ? parseInt(topn, 10) : 10);
  if (result.error) return res.status(404).json(result);
  res.json(result);
});

app.get('/api/similarity', (req, res) => {
  const { word1, word2 } = req.query;
  if (!word1 || !word2) return res.status(400).json({ error: 'word1, word2 パラメータが必要です' });
  const result = w2v.similarity(word1, word2);
  if (result.error) return res.status(404).json(result);
  res.json(result);
});

app.post('/api/analogy', (req, res) => {
  const { positive, negative, topn } = req.body;
  if (!Array.isArray(positive) || !Array.isArray(negative)) {
    return res.status(400).json({ error: 'positive, negative は配列で指定してください' });
  }
  const result = w2v.analogy(positive, negative, topn || 10);
  if (result.error) return res.status(404).json(result);
  res.json(result);
});

app.post('/api/vectors2d', (req, res) => {
  const { words } = req.body;
  if (!Array.isArray(words)) {
    return res.status(400).json({ error: 'words は配列で指定してください' });
  }
  const result = w2v.vectors2d(words);
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

console.log('word2vecモデルを読み込み中...');
const startedAt = Date.now();
w2v.load();
console.log(`読み込み完了 (${((Date.now() - startedAt) / 1000).toFixed(1)}秒)`);

app.listen(PORT, () => {
  console.log(`http://localhost:${PORT} で起動しました`);
});

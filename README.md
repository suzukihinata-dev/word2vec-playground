# word2vec playground

日本語word2vecモデル [chiVe](https://github.com/WorksApplications/chiVe) (v1.3 mc90, 41万語/300次元) で遊べるWebアプリ。Node.js単体で動作し、Python/gensimは不要。

## 機能

- 類似語検索: 単語に意味的に近い単語の上位N件を表示
- アナロジー演算: 「A - B + C = ?」(例: 王様 - 男 + 女 = 女王)
- 類似度比較: 2語のコサイン類似度を計算
- 2次元可視化: 複数の単語ベクトルをPCAで2次元に圧縮して散布図表示

## セットアップ

```bash
npm install
npm run setup   # モデルダウンロード(約566MB) + キャッシュ生成
npm start        # http://localhost:3000
```

`npm run setup` は `download-model`(chiVeアーカイブの取得・展開)と `build-cache`(word2vecテキスト形式をFloat32バイナリ+語彙JSONに変換)を順に実行する。生成物は `data/` 以下に置かれ、gitには含めない(`.gitignore`済み)。

## ディレクトリ構成

- `scripts/download-model.sh` — モデルアーカイブのダウンロード・展開
- `scripts/build-cache.js` — テキスト形式 → 高速ロード用バイナリキャッシュへの変換
- `src/word2vec.js` — ベクトル検索のコアロジック(類似語・アナロジー・類似度・PCA)
- `src/server.js` — Express API + 静的ファイル配信
- `public/` — フロントエンド(素のHTML/CSS/JS、グラフ描画にChart.js CDNを使用)

# ハンドベル合奏 🔔

9つのハンドベルをタップして演奏できる音のおもちゃです。曲をえらぶと、次にたたくベルが光ります。

公開URL: https://xmas-handbell.naokiondawork.workers.dev

## できること

- フリー演奏 / ジングルベル / もろびとこぞりて / きよしこの夜（どれもパブリックドメインの曲）
- 「お手本をきく」で自動演奏
- パソコンでは A〜L キーでも鳴らせます
- 音は Web Audio でその場で合成（音声ファイルなし）

スマホ・パソコンのどちらでも遊べます。ビルド不要の静的サイト（HTML / CSS / JavaScript）です。

## ローカルで動かす

```bash
npm install
npm run dev
```

または `public/` をそのまま静的サーバーで開いても動きます。

## デプロイ

Cloudflare Workers（静的アセット）に GitHub 連携でデプロイしています。`main` に push すると自動で反映されます。

- ビルドコマンド：なし
- デプロイコマンド：`npx wrangler deploy`

## OGP画像

`public/og.png` は `tools/og.html` をヘッドレス Chrome で 1200×630 に撮影したものです（ローカルサーバー経由で開いてください）。

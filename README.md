# きさらぎ駅からの脱出

Vite + React + TypeScript で構成した静的 SPA です。サーバーサイド処理や API ルートは使用していません。

ソースは `apps/src/`（このリポジトリの `src/`）にあります。`components/` には props で表示内容を受け取る共通 UI のみを置き、シナリオなどアプリ固有の要素は `features/` に置きます。

URL は `src/constants/routes.ts`、URL と画面の対応は `src/routes/AppRouter.tsx`、ページ単位のレイアウトは `src/pages/` に配置します。`BrowserRouter` で `https://imada-s.github.io/apps/kisaragi-station` 形式の URL を使い、GitHub Pages 用の `public/404.html` で直接アクセス時のパスを復元します。

## 開発・ビルド

- `npm install` — 依存関係をインストール
- `npm run dev` — 開発サーバーを起動
- `npm run build` — 型チェック後に `dist/` へ静的ビルド
- `npm run preview` — ビルド結果を確認

## GitHub Pages

`.github/workflows/deploy.yml` が `main` または `master` への push 時にビルドし、ルートの `dist/` を公開します。GitHub リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定してください。

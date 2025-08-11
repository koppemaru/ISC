# 国際戦略講座 復習アプリ (MVP+)

Vercel で公開できる Vite + React + Tailwind のプロジェクトです。

## ローカル実行
```bash
npm i
npm run dev
```

## ビルド
```bash
npm run build
npm run preview
```

## Vercel デプロイ
1. GitHub にこのフォルダを push
2. Vercel ダッシュボードで「New Project」→ 対象リポジトリを選択
3. Framework = Vite、Build Command = `npm run build`、Output = `dist`
4. Deploy

依存: react, recharts, mammoth, tailwindcss

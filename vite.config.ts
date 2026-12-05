import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 相対パスにすることで GitHub Pages のユーザー/プロジェクトページ両方で動作します。
export default defineConfig({
  plugins: [react()],
  base: './',
});

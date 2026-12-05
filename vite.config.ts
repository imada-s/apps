import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [react()],
    // GitHub Pages のプロジェクトページでは /apps/、ローカル開発では / を使います。
    base: env.VITE_BASE_PATH || '/',
  };
});

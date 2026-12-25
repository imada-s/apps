import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [react()],
    // 相対パスならプロジェクトページと独自ドメインの両方で配信できます。
    base: env.VITE_BASE_PATH || '/',
  };
});

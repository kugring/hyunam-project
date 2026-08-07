import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { codeInspectorPlugin } from 'code-inspector-plugin';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [
    codeInspectorPlugin({
      bundler: 'vite',
      editor: 'cursor',
      hotKeys: ['altKey'],
    }),
    react(),
    tailwindcss(),
  ],
  // PORT가 있으면 우선. 기본 8243, LAN·외부 기기 접속용으로 모든 인터페이스에 바인딩한다.
  server: {
    host: true,
    port: Number(process.env.PORT) || 8243,
    strictPort: true,
  },
  preview: {
    host: true,
    port: Number(process.env.PORT) || 8243,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});

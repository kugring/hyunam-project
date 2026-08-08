import { defineConfig } from 'vitest/config';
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
  /*
   * 단위 테스트. 화면 전체가 아니라 **판단이 들어간 순수 로직**만 본다 —
   * 토큰 회전, D-day 계산, 콘티 재정렬 같은 것들. 렌더 결과·대비·라우트는
   * verify:a11y·verify:render-contrast·verify:routes가 이미 실물로 잰다.
   */
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});

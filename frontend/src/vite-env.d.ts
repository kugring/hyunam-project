/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_LIVE?: string;
  readonly VITE_API_BASE_URL?: string;
  /** 비프로덕션 도메인 플로팅. DEV가 아닐 때 true면 표시. */
  readonly VITE_SHOW_DOMAIN_FLOAT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

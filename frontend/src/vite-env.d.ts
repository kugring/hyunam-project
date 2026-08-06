/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_LIVE?: string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

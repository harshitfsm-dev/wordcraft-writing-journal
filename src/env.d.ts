interface ImportMetaEnv {
  /** Origin of the Daymark API, e.g. `https://api.example.com`. Empty means same origin (the dev server proxies `/api`). */
  readonly VITE_API_BASE_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

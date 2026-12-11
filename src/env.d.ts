interface ImportMetaEnv {
  /** Origin of the Daymark API, e.g. `https://api.example.com`. Empty means same origin (the dev server proxies `/api`). */
  readonly VITE_API_BASE_URL?: string;
  /** `true` serves all data from an in-browser mock instead of the API, so the app runs without the backend. */
  readonly VITE_USE_MOCK?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

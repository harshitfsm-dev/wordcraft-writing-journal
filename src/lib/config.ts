/** Origin of the Daymark API. Set `VITE_API_BASE_URL`; empty means same origin. */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").trim().replace(/\/+$/, "");
/** Origin of inkwell-gen, the service that answers questions. Set `VITE_CHAT_BASE_URL`; empty means same origin. */
export const CHAT_BASE_URL = (import.meta.env.VITE_CHAT_BASE_URL ?? "").trim().replace(/\/+$/, "");
/** Run against an in-browser fake API (src/services/mockApi.ts) instead of the Daymark API. Set `VITE_USE_MOCK=true`. */
export const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? "").trim().toLowerCase() === "true";

/** Origin of the Daymark API. Set `VITE_API_BASE_URL`; empty means same origin. */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").trim().replace(/\/+$/, "");

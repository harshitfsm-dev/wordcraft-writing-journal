# UI-only mock application
- [x] Remove the Cloud SDK dependency and isolate platform-managed Cloud files from the app.
- [x] Verify mock sign-in, journal feedback, saved vocabulary, and exports without Cloud requests.
- [x] Add browser-saved image and file attachments to journal entries and show previews/download links on entry details.

# Approved behavior-preserving cleanup
- [x] Add characterization tests for filtering, category cascades, and feedback lifecycle.
- [x] Remove unused UI scaffolding and exclusive dependencies.
- [x] Share clipboard, pronunciation, and single-entry export actions.
- [x] Consolidate query keys and targeted refreshes with tests.
- [x] Verify signed-in flows and mobile navigation; document shared boundaries.# Connect to the Daymark API
- [x] Add `VITE_API_BASE_URL`, a dev proxy for `/api`, and a shared API client with bearer-token auth.
- [x] Replace the localStorage mock services (auth, categories, posts, feedback, vocabulary, attachments) with API calls.
- [x] Use refresh-cookie sessions, server-side post filters, per-user categories and vocabulary (with source post).
- [ ] Remaining backend gaps: current-user endpoint, stored vocabulary suggestions, richer AI output, create-without-analysis.

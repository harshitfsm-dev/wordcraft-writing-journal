<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture
- Frontend-only: all data lives in localStorage via `src/utils/storage.ts`; UI talks only to async mock services in `src/services/*` so a real backend can replace them without touching components.
- Keep platform-managed Cloud integration files unreferenced and excluded from app compilation; the mock-only app must not depend on a Cloud SDK or make Cloud requests.
- Writing feedback is produced by `src/data/mockFeedback.ts` behind `writingFeedbackService`; components depend only on the `WritingFeedback` type.
- Signed-in pages live under the `_authenticated` pathless layout, which guards on the client because the session is in localStorage.
- Markdown export is split in three: `src/utils/markdown.ts` (HTML→Markdown, front matter, filenames), `src/services/exportService.ts` (builds the Blob and picks the filename), `src/utils/download.ts` (hands it to the browser). UI only calls the service then `deliverFile` — never JSZip or storage directly — so exports stay testable and swappable.
- Query keys live in `src/hooks/useData.ts`; each mutation invalidates only the roots it can change (category changes include posts and feedback because deletion cascades) — avoids refetching unrelated data.
- Shared browser actions (`copy`, `pronounce`) live in `src/utils/browserActions.ts` and single-entry export in `src/utils/exportActions.ts` — one implementation per action.
- Post attachments are stored as data URLs with each local post and rendered by one shared attachment item, keeping create, edit, and detail views consistent without Cloud storage.

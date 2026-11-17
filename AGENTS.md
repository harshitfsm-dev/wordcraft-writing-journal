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
- Writing feedback is produced by `src/data/mockFeedback.ts` behind `writingFeedbackService`; components depend only on the `WritingFeedback` type.
- Signed-in pages live under the `_authenticated` pathless layout, which guards on the client because the session is in localStorage.
- Markdown export is split in three: `src/utils/markdown.ts` (HTML→Markdown, front matter, filenames), `src/services/exportService.ts` (builds the Blob and picks the filename), `src/utils/download.ts` (hands it to the browser). UI only calls the service then `deliverFile` — never JSZip or storage directly — so exports stay testable and swappable.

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
- Journal data and demo accounts remain in localStorage via `src/utils/storage.ts`; UI uses services so persistence can be replaced without changing components.
- Vocabulary practice uses a public, CSRF-protected server function and AI Gateway, with validated supplied text and no journal reads; browser-local demo sessions cannot authorize server access to private data.
- Keep AI prompts and inference in server-function handlers and load generated Gateway model declarations through `src/ai-gateway.types.ts` so contracts remain typed and secrets stay server-only.
- Writing feedback is produced by `src/data/mockFeedback.ts` behind `writingFeedbackService`; components depend only on the `WritingFeedback` type.
- Signed-in pages live under the `_authenticated` pathless layout, which guards on the client because the session is in localStorage.
- Markdown export is split in three: `src/utils/markdown.ts` (HTML→Markdown, front matter, filenames), `src/services/exportService.ts` (builds the Blob and picks the filename), `src/utils/download.ts` (hands it to the browser). UI only calls the service then `deliverFile` — never JSZip or storage directly — so exports stay testable and swappable.

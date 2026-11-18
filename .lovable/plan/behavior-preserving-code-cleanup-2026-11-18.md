# Behavior-preserving code cleanup

## Confirmed findings
- **Unused scaffolding:** 28 UI files have no importers. Several packages are used only by those files. They add maintenance work, even if unused code is already excluded from the shipped app.
- **Duplicated browser actions:** single-entry Markdown downloads are implemented twice, and pronunciation is implemented twice. Clipboard handling also lives inside the feedback screen’s component module but is used by vocabulary. Changes currently need to be coordinated across screens.
- **Broad refreshes:** category, post, and feedback mutations refresh every query, including unrelated data. This creates unnecessary reads and makes dependencies harder to understand.
- **Coverage gaps:** filtering, category deletion modes, and feedback becoming outdated lack dedicated regression tests, making cleanup riskier. All 16 existing tests pass.

## Ordered cleanup
1. **Protect existing behavior.** Add focused characterization tests for post filtering/sorting, category deletion modes, and the edit → outdated feedback → reanalysis lifecycle. Run these alongside existing tests before reorganizing code.
2. **Delete unused UI scaffolding and exclusive packages.** Verify the import graph before deletion; preserve framework entry points, public service interfaces, and platform-managed files. Run tests and confirm sign-in, dashboard, editor, and navigation still render in the preview.
3. **Reuse browser actions.** Move clipboard and pronunciation into a shared browser-action module and extract the repeated single-entry export action. Keep existing buttons, messages, service interfaces, and service → file-delivery boundaries unchanged. Test clipboard success/failure and export delivery; verify copying, vocabulary actions, and Markdown downloads in the preview.
4. **Consolidate query keys and refreshes.** Use shared keys and explicit mutation dependencies, including category-deletion cascades. Preserve cache clearing when accounts change. Test affected-query refreshes and verify create/edit/analyze, deletion, and saved vocabulary in the preview.
5. **Final verification.** Run the complete test suite, check preview errors, and verify the main signed-in mock workflow and mobile navigation. Document the shared-module boundaries.

## Scope limits
- No visual redesign, feature changes, live AI, API Gateway, or Cloud requests.
- Do not split every module just to make files smaller; extract only genuinely shared behavior.
- Preserve public exports and interfaces even when they have no current internal caller.
- Keep generated Cloud files unreferenced and excluded; do not edit or delete managed files.
- Leave behavior-changing fixes for a separate request: query failures currently resemble empty results, some async actions lack failure handling, and the “remember me” marker has no reader. These are confirmed but are not safe dead-code deletions.

## Security scan status
The current dependency scan reports no findings. There is no recent deep-scan result; run a scan from the Security tab for that assessment. This cleanup does not establish that the app is secure.

## Technical approach
Retain frontend-only localStorage behind async mock services. Shared browser actions stay outside feature components; export packaging stays in the export service, and browser file delivery stays in its existing utility. Query refresh tests must include indirect effects such as category deletion removing entries and feedback.
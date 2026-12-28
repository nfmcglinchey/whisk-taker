# Whisk Taker
Good food. Worth the risk.

Phase 2 local-only PWA: create, edit, delete, favorite and filter recipes; create/rename/delete named collections; attach photos; import one or multiple DOCX documents with individual editable review; retain original documents and text; export and restore a versioned local backup. Three clearly labeled illustrative recipes seed a new installation. Existing Phase 1 records and preferences migrate in place.

## Run and test
Node 22+; `npm ci`; `npm run dev`. Production/offline: `npm run build`; `npm run preview`. Automated checks: `npm test`; `npx playwright install chromium`; `npm run test:e2e`.

## Deployment
The `main` branch remains reserved for approved production. Only `development` deploys the preview via GitHub Actions. Public repository contains sample data and synthetic test documents only, never imported private recipes.

## Local architecture and privacy
`createRepository` is the data boundary for Dexie/IndexedDB. Recipes, collections and assets have stable IDs, revision counters, schema versions, timestamps and soft-delete markers. The v2 migration keeps v1 recipes and theme. Recipe writes and restore are transactional. Firebase can later implement an authenticated household-scoped sync adapter and reconcile revisions/tombstones; no cloud service is configured. Documents are converted locally with Mammoth (external file access disabled), DOMPurify sanitization, and text-only rendering. Original DOCX is preserved, deduplicated by SHA-256 hash. Imported photos remain local and user-added photos are resized. OCR, arbitrary document layout detection and automatic semantic quantity normalization are not supported; confirm extracted text before saving. Only JPEG/PNG/WebP/GIF images are supported; unsupported formats remain in the original DOCX. Document limit 30 MB; restore limit 150 MB. Keep manual backups; browser local storage may be cleared. Restore replaces the whole local cookbook after explicit confirmation. No recipe content is sent to the hosting server.

## Next phase
Cooking mode, serving scaling, ingredient checklists, timers and wake lock are not in Phase 2. Meals, groceries and Firebase sync remain deferred.

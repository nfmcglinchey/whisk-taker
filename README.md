# Whisk Taker
Good food. Worth the risk.

Phase 1 development preview: responsive React/TypeScript PWA, IndexedDB/Dexie data foundation, local sample recipes and favorites, appearance preferences, offline app shell and five navigation tabs. Sample recipes are illustrative rather than complete cooking instructions. Import, cooking tools, meal planning, grocery lists and Firebase are intentionally not implemented in Phase 1.

## Run locally
Node 22+; npm ci; npm run dev. For an offline production build: npm run build, npm run preview. Tests: npm test; npx playwright install chromium; npm run test:e2e.

## Deployment
Main is reserved for approved production. Development branch contains Phase 1 and its GitHub Pages workflow. Set Pages source to GitHub Actions. Only development deploys. Public source contains generic sample data and visuals, not personal recipes.

## Architecture
RecipeRepository separates UI from local persistence. Each recipe has a stable ID, revision, schema version, timestamps, deletion marker and sync state. Future Firebase integration must add an authenticated household-scoped sync adapter and conflict handling; no cloud code or credentials currently exist. Local browser storage is not a backup.

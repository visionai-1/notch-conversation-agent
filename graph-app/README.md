# Shareffi Graph

Force-directed graph view of the `shareffi`-tagged notes from your Obsidian vault plus their connected neighbors. Reads directly from Supabase — no backend service of its own.

## Setup

```bash
cd graph-app
npm install
cp .env.example .env
# fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
```

The Supabase project ref expected by default is `wlfufgnqyukfacmdwupb` (the `shareffi-dev` project). Change `VITE_SUPABASE_URL` if you point this at a different project.

## Schema

```bash
# Apply the SQL in supabase/migrations/0001_init.sql to your project.
# Either via the Supabase CLI:
supabase db push
# or paste the SQL into the Supabase SQL editor.
```

It creates two tables:

- `notes(id, title, tags[], content)`
- `links(src, dst)` (FK → notes)

Both have public read RLS so the anon key can fetch them from the browser.

## Import a vault

```bash
npm run import -- /path/to/your/obsidian/vault
```

The script walks every `*.md` under the path, parses YAML frontmatter `tags:`, picks up inline `#tags`, and turns `[[wiki-links]]` into edges. Each markdown filename becomes the note title. Existing rows are upserted on `title`; links are replaced wholesale.

A tiny demo vault lives in `fixtures/vault/` if you want to try it without your real data:

```bash
npm run import -- ./fixtures/vault
```

## Run

```bash
npm run dev
# open http://localhost:5174
```

The default landing view shows every note tagged `shareffi` plus its 1-hop neighbors. Use the toolbar to change hop depth, search by title, or reload after re-importing.

## Configuration

- `VITE_LIKE_TAG` — change the "liked" tag from `shareffi` to anything else.
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` — public, bundled into the client.
- `SUPABASE_SERVICE_ROLE_KEY` — server-side only, used by the importer; never expose.

## Notes

- This app lives as a sibling directory inside `notch-conversation-agent` but shares no code with the chat app and runs on a different port (5174 vs 5173).
- For larger vaults you can raise the BFS hop depth in the toolbar; at very large scales consider materializing a `liked_subgraph` view to skip the client-side BFS.

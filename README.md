# Nedu (`jpd123`)

- **Production URL:** https://www.nhatedu.com
- **Vocabulary Index Endpoint (Lightweight / AI Agents):** `GET https://www.nhatedu.com/api/vocab-index`
  - Modes: `stats`, `overview` (default), `words`, `groups`, `full` (requires `id`/`ids`)
  - Filters: `id`, `ids`, `grade`, `subject`, `tag`, `type`, `q`, `word`, `sort`, `limit`, `offset`
  - Full guide: [docs/VOCAB_INDEX_API.md](docs/VOCAB_INDEX_API.md) (or `GET /api/vocab-index?help=1`)
- **Admin Import Endpoint:** `POST https://www.nhatedu.com/api/admin-import`
  - **Auth Header:** `Authorization: Bearer <ADMIN_IMPORT_TOKEN>`
  - **Actions:** `import`, `list`, `get`, `delete`, `rebuild_vocab_summary`
  - **Payload:** `{ "collection": "flashcards", "overwrite": false, "items": [...] }`
  - **Server Env Vars (Vercel):** `FIREBASE_SERVICE_ACCOUNT`, `ADMIN_IMPORT_TOKEN`

## Development

```bash
npm install
npm run dev
npm run build
```

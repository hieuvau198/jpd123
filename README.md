# Nedu (`jpd123`)

- **Production URL:** https://www.nhatedu.com
- **Admin Import Endpoint:** `POST https://www.nhatedu.com/api/admin-import`
  - **Auth Header:** `Authorization: Bearer <ADMIN_IMPORT_TOKEN>`
  - **Payload:** `{ "collection": "flashcards", "overwrite": false, "items": [...] }`
  - **Server Env Vars (Vercel):** `FIREBASE_SERVICE_ACCOUNT`, `ADMIN_IMPORT_TOKEN`

## Development

```bash
npm install
npm run dev
npm run build
```

# EdgeVault
Unified Cloudflare Worker serving the EdgeVault dashboard and API from one deployment.

## Cloudflare resources
- Worker: `edgevault`
- D1 binding `EDGEVAULT_DB`: `edgevault-main-db`
- KV binding `EDGEVAULT_KV`: `edgevault-main-kv`
- Static Assets binding: `ASSETS` (Vite output in `../dist`)

## Runtime configuration
Set sensitive values as Worker Secrets:
- `SETUP_TOKEN`: one-time high-entropy bootstrap secret
- `B2_KEY_ID`: Backblaze application key ID
- `B2_APPLICATION_KEY`: Backblaze application key

Set Worker Variables:
- `B2_ENDPOINT`: `https://s3.us-east-005.backblazeb2.com`
- `B2_REGION`: `us-east-005`
- `B2_BUCKET`: existing Backblaze bucket name
- `CORS_ORIGIN`: exact dashboard origins, comma-separated
- `SESSION_TTL_SECONDS`: `604800`

Never commit credentials. Do not use wildcard CORS in production.

## Local development
```sh
npm install
npm run d1:local
npm run dev
```
Review migrations before applying them to remote D1 with `npm run d1:remote`.

## API
- `GET /health`
- `POST /v1/auth/setup` (one-time owner bootstrap; requires `x-setup-token`)
- `POST /v1/auth/login`
- `GET /v1/auth/me`
- `POST /v1/auth/logout`
- `GET|POST /v1/api-keys`
- `DELETE /v1/api-keys/:id`
- `GET|POST /v1/buckets`
- `GET /v1/files`
- `POST /v1/files/presign-upload`
- `POST /v1/files/:id/complete`
- `POST /v1/files/:id/presign-download`
- `DELETE /v1/files/:id`
- `GET /v1/dashboard/summary`

File bytes transfer directly between the browser and Backblaze B2 through short-lived S3 Signature V4 URLs. The Worker handles metadata and authorization.

## Current limitations
Multipart upload, inbound S3-compatible Signature V4 gateway, provider administration/routing/failover, background cleanup and production observability remain future work. The current storage adapter is Backblaze B2.

## Deployment
Build from repository root so Vite produces `dist`, then deploy using `backend/wrangler.toml`. Do not delete the legacy `edgevault-api` Worker until the unified Worker passes production health and storage tests. Remote D1 migrations are not run automatically by CI.

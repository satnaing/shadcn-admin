# EdgeVault API

Cloudflare Workers API for EdgeVault. The dashboard remains a separate application.

## Cloudflare bindings

- D1: `EDGEVAULT_DB` -> `edgevault-main-db`
- KV: `EDGEVAULT_KV` -> `edgevault-kv`

## Required secrets

Set these as Worker secrets, never as plain variables or committed files:

- `SETUP_TOKEN`: one-time high-entropy bootstrap secret
- `B2_ENDPOINT`: Backblaze S3 endpoint, e.g. `https://s3.us-east-005.backblazeb2.com`
- `B2_BUCKET`: existing B2 bucket name
- `B2_KEY_ID`: Backblaze application key ID
- `B2_APPLICATION_KEY`: Backblaze application key

Set `CORS_ORIGIN` as a variable to the exact dashboard origin(s), comma-separated. Do not use a wildcard in production.

## Local development

```sh
npm install
npm run d1:local
npm run dev
```

Before applying the migration to the remote D1 database, inspect the SQL and explicitly approve the production schema change:

```sh
npm run d1:remote
```

## API

- `GET /health`
- `POST /v1/auth/setup` (requires `x-setup-token`; one-time only)
- `POST /v1/auth/login` (10 failed attempts per IP per 15 minutes)
- `GET /v1/auth/me`
- `POST /v1/auth/logout`
- `GET|POST /v1/api-keys`
- `DELETE /v1/api-keys/:id`
- `GET|POST /v1/buckets`
- `GET /v1/files`
- `POST /v1/files/presign-upload`
- `POST /v1/files/:id/complete` (verifies object with a signed HEAD request and checks size)
- `POST /v1/files/:id/presign-download`
- `DELETE /v1/files/:id` (deletes the B2 object and metadata)
- `GET /v1/dashboard/summary`

Uploads use short-lived (15 minute) S3 Signature V4 URLs. File bytes move directly between the browser and B2, not through the Worker. Uploads are limited to 5,000,000,000 bytes per request.

## Current scope and limitations

- The B2 implementation is behind a `StorageProvider` interface; it is the first S3-compatible adapter.
- Multipart upload, inbound S3 Signature V4 gateway, provider failover/routing, background cleanup and production observability remain later phases.
- Remote D1 migration and Worker deployment are not run automatically by this repository change.


## Unified Worker deployment

The production Worker is `edgevault`. Its dedicated resources are `edgevault-main-db` (D1, WNAM) and `edgevault-main-kv` (KV). The Worker serves the Vite frontend from `../dist` and handles `/v1/*` plus `/health` in the same ES-module Worker. Do not deploy the `backend` directory as a separate `edgevault-api` Worker.

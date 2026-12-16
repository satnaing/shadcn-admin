# EdgeVault API

Cloudflare Workers API for EdgeVault. The dashboard remains a separate application.

## Cloudflare bindings

- D1: `EDGEVAULT_DB` -> `edgevault-db`
- KV: `EDGEVAULT_KV` -> `edgevault-kv`

## Required secrets

Set these as Worker secrets, never as plain variables or committed files:

- `SETUP_TOKEN`: one-time high-entropy bootstrap secret
- `B2_ENDPOINT`: Backblaze S3 endpoint, e.g. `https://s3.us-west-004.backblazeb2.com`
- `B2_BUCKET`: existing B2 bucket name
- `B2_KEY_ID`: Backblaze application key ID
- `B2_APPLICATION_KEY`: Backblaze application key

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
- `POST /v1/auth/login`
- `GET /v1/auth/me`
- `POST /v1/auth/logout`
- `GET|POST /v1/buckets`
- `GET /v1/files`
- `POST /v1/files/presign-upload`
- `POST /v1/files/:id/complete` (verifies object with a signed HEAD request and checks size)
- `POST /v1/files/:id/presign-download`
- `DELETE /v1/files/:id` (deletes the B2 object and metadata)
- `GET /v1/dashboard/summary`

Uploads use short-lived (15 minute) S3 Signature V4 URLs. File bytes move directly between the browser and B2, not through the Worker.

## Current scope and limitations

- Single-request uploads up to 5 GiB; multipart upload is not implemented.
- The B2 adapter uses the S3-compatible API and is the first provider implementation.
- API-key management, inbound S3 Signature V4 gateway, multipart lifecycle, provider failover/routing, background cleanup and production observability remain later phases.
- CORS must be restricted by setting `CORS_ORIGIN` to the exact dashboard origin(s).
- The D1 migration and Worker deployment are not run automatically by this repository change.

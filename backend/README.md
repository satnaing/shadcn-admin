# EdgeVault API

Cloudflare Workers API for EdgeVault. The dashboard is kept separate from this service.

## Bindings

- D1: `DB` -> `edgevault-db`
- KV: `KV` -> `edgevault-kv`

Configure secrets before enabling setup or B2 operations:

- `SETUP_TOKEN`: one-time high-entropy bootstrap secret
- `B2_ENDPOINT`: Backblaze S3 endpoint, e.g. `https://s3.us-west-004.backblazeb2.com`
- `B2_BUCKET`: existing B2 bucket name
- `B2_KEY_ID`: Backblaze application key ID
- `B2_APPLICATION_KEY`: Backblaze application key

Do not commit credentials or put them in D1.

## Local development

Install Wrangler in your environment, then:

```sh
npx wrangler d1 migrations apply edgevault-db --local
npx wrangler dev
```

For a remote database, inspect the migration and explicitly approve before running:

```sh
npx wrangler d1 migrations apply edgevault-db --remote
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
- `POST /v1/files/:id/complete`
- `POST /v1/files/:id/presign-download`
- `DELETE /v1/files/:id` (deletes metadata only; object cleanup is not yet enabled)
- `GET /v1/dashboard/summary`

Uploads use short-lived (15 minute) S3 Signature V4 URLs so file bytes go directly from the browser to B2, not through the Worker.

## Important limitations in this first backend slice

- B2 credentials and bucket must be configured by the account owner.
- This release supports single-request uploads up to 5 GiB; multipart upload is not implemented.
- The completion endpoint records the client-reported upload completion; server-side object verification must be added before production.
- File deletion currently removes metadata only, never the B2 object.
- The first admin is created only through the one-time setup endpoint.
- The remote D1 migration and Worker deployment are intentionally not run from this change.

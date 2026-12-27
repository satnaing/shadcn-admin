# EdgeVault

EdgeVault is a Cloudflare Workers-based object storage control plane with a modular S3-compatible storage backend. The dashboard UI is based on [Shadcn Admin](https://github.com/satnaing/shadcn-admin) and the API is maintained in `backend/`.

## Project structure

- `backend/src`: Cloudflare Worker API
- `backend/migrations`: D1 schema migrations
- `backend/wrangler.toml`: Cloudflare Worker and resource bindings

See [backend/README.md](backend/README.md) for setup, secrets, API routes, and current implementation boundaries.

## Safety

Never commit storage credentials, setup tokens, session tokens, or API keys. Remote database migrations and Worker deployments require an explicit production-change approval.

# ecommerce-frontend

Storefront for the Vendure e-commerce platform, based on the official
[Vendure Next.js storefront starter](https://docs.vendure.io/guides/storefront/storefront-starters).
It was split out of the `@vendure/create` monorepo into its own repository;
the backend lives in a separate repository.

This repository builds the storefront into a Docker image and hands the new
image tag to the GitOps repository. It never deploys to the cluster itself:
Argo CD picks up the change from the GitOps repository.

## How a change reaches the cluster

| Git branch          | GitHub Environment |
|---------------------|--------------------|
| `develop`, `staging` | Staging            |
| `main`, `prod`       | Production         |

On every push to one of these branches, `.github/workflows/ci-cd.yaml`:

1. **Verifies** the code: lint, type check and unit tests.
2. **Picks the environment** from the branch name (table above).
3. **Checks the environment settings** and stops early if one is missing.
4. **Builds and pushes** the image to GHCR, tagged `<TAG_PREFIX>-<short commit SHA>`.
   The tag is never reused, so every deploy can be traced to a commit and
   rolled back by reverting one line in the GitOps repository.
5. **Updates the GitOps repository**: sets `image.tag` in the environment's
   values file and pushes, retrying if the backend pipeline pushed at the same time.

Pull requests into these branches run only step 1. Deploys to the same
environment run one at a time, so an older run cannot overwrite a newer tag.

## GitHub Environment settings

Both environments (`Staging`, `Production`) use the **same names** with
different values, so the workflow has no per-environment logic.

| Name                    | Type     | Example (Staging)                                 | Notes |
|-------------------------|----------|---------------------------------------------------|-------|
| `REGISTRY`              | variable | `ghcr.io`                                         | |
| `IMAGE_NAME`            | variable | `cloudops-engineering-works/ecommerce-frontend`   | lowercase |
| `TAG_PREFIX`            | variable | `stg`                                             | start of every image tag |
| `NEXT_PUBLIC_SITE_URL`  | variable | `https://staging.shop.example.com`                | baked into the image |
| `NEXT_PUBLIC_SITE_NAME` | variable | `Vendure Store`                                   | optional, baked into the image |
| `VENDURE_ASSET_URL`     | variable | `https://api.staging.shop.example.com/assets/`    | optional, see [Product images](#product-images) |
| `GITOPS_REPO`           | variable | `cloudops-engineering-works/<gitops-repo>`        | |
| `GITOPS_VALUES_FILE`    | variable | path of this app's values file for the environment | |
| `GITOPS_TOKEN`          | secret   | token with write access to the GitOps repository  | |

GHCR login uses the workflow's own `GITHUB_TOKEN`, so no registry secret is needed.

## Build time vs. run time

**Build time** (Docker build arguments, one image per environment):
`NEXT_PUBLIC_*` values are compiled into the JavaScript sent to the browser,
and `next.config.ts` (including the allowed image hosts) is fixed when the
image is built. That is why Staging and Production get separate images.

The build does not need the backend. `ci/build.sh` starts a small stub of the
Shop API (`ci/stub-api.mjs`) that answers the few queries the build makes,
with empty data.

**Run time** (container environment, set by the Helm chart):

| Variable               | Required | Notes |
|------------------------|----------|-------|
| `VENDURE_SHOP_API_URL` | yes      | Only used by the server, so it can be the backend's internal Service address, e.g. `http://<backend-service>:3000/shop-api` |
| `REVALIDATION_SECRET`  | yes      | From a Kubernetes Secret; used by `/api/revalidate` and by the startup cache refresh |
| `HOSTNAME`             | in Kubernetes | Set to `0.0.0.0`. Kubernetes sets it to the pod name, and the server would then listen only on the pod IP, which breaks `kubectl port-forward` |
| `VENDURE_CHANNEL_TOKEN`| no       | Defaults to `__default_channel__` |
| `PORT`                 | no       | Defaults to `3001` |

## What the container does when it starts

The image runs `node start.mjs` (`docker/start.mjs`), which starts the
Next.js server and then calls its own `/api/revalidate` once. Pages prerendered
during the build contain the stub's empty data, and every container has its
own cache, so each container refreshes its own copy. Look for this log line:

```
warm-cache: refreshed build-time caches (collections, navbar-collections, mobile-nav, footer)
```

The script also passes stop signals to the server, so pods shut down cleanly.

## Endpoints for Kubernetes

| Path              | Purpose |
|-------------------|---------|
| `/api/health`     | Liveness and readiness probes. Answers `200 {"status":"ok"}` without calling the backend, so a backend outage does not restart frontend pods |
| `/api/revalidate` | Refreshes cached data by tag. Needs `Authorization: Bearer <REVALIDATION_SECRET>` |

## Product images

Vendure builds image URLs from the backend's `assetUrlPrefix`, and Next.js
only optimizes images from allowed hosts. `next.config.ts` allows:

- `VENDURE_ASSET_URL`, if set, when the backend serves images from its own domain, or
- otherwise `<NEXT_PUBLIC_SITE_URL>/assets/`, when the ingress routes `/assets`
  on the storefront's domain to the backend.

Production images do not fetch images from private IP addresses (this
protects against SSRF), so the asset host must resolve to a public address.

## Local development

Requires Node.js 24 and a Vendure backend on `http://localhost:3000`.

```bash
npm ci
cp .env.example .env.local
npm run dev                 # http://localhost:3001
```

Checks that CI runs:

```bash
npm run lint
npm run check-types
npm test
```

Build and run the production image locally:

```bash
docker build -t ecommerce-frontend --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3001 .
docker run --rm -p 3001:3001 --add-host=host.docker.internal:host-gateway \
  -e VENDURE_SHOP_API_URL=http://host.docker.internal:3000/shop-api \
  -e REVALIDATION_SECRET=local-secret \
  ecommerce-frontend
```

Product images from a backend on `localhost` will not load in this production
image (see above); use `npm run dev` for that.

More about the starter's structure: [`docs/architecture.md`](docs/architecture.md).

<!-- Frontend CI pipeline validation -->

<!-- Final frontend CI/CD validation -->

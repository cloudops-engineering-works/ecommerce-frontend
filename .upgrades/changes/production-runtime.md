---
type: minor
areas:
  - authentication
  - cart
  - checkout
  - collections
  - products
  - platform.next
  - platform.vendure
  - site
  - tooling
---

## Intent

Prepare the storefront for containerized Kubernetes deployment,
environment-specific configuration, multiple replicas, and
automated GitOps delivery.

## Invariants

- Vendure Shop API configuration remains server-side.
- Authentication tokens remain isolated between customers.
- GraphQL requests have bounded timeouts.
- Customer-specific responses are not publicly cached.
- Liveness does not depend on backend availability.
- Readiness verifies backend connectivity.
- Container images run as a non-root user.
- Production builds do not require deployed AWS infrastructure.
- CI/CD publishes only successfully validated images.

## Integration guidance

Configure runtime API connectivity through environment variables
and provide public metadata at image build time.

Enable secure authentication cookies when HTTPS is available.

Preserve locale routing, feature boundaries, GraphQL operations,
and downstream storefront customizations.

Catalog caches are replica-local and provide eventual consistency.
Do not assume that revalidation synchronizes all replicas.

Configure browser-accessible Vendure asset URLs.

## Verification

- Validate upgrade metadata and architecture boundaries.
- Run unit tests, lint, and TypeScript checks.
- Build and scan the standalone container image.
- Verify frontend liveness and backend readiness.
- Verify storefront HTTP responses.
- Verify environment-specific GitOps image updates.

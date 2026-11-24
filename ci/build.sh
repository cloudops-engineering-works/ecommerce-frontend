#!/bin/sh
# Runs `next build` against the stub Shop API (see stub-api.mjs for why).
set -e

node ci/stub-api.mjs &
STUB_PID=$!
trap 'kill $STUB_PID 2>/dev/null' EXIT

# Wait up to 10 seconds for the stub to accept connections
for i in 1 2 3 4 5 6 7 8 9 10; do
    if node -e "fetch('http://localhost:4000/').then(() => process.exit(0), () => process.exit(1))"; then
        break
    fi
    sleep 1
done

VENDURE_SHOP_API_URL=http://localhost:4000/shop-api \
REVALIDATION_SECRET=build-only \
npm run build
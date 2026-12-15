#!/bin/sh
set -eu

export NEXT_TELEMETRY_DISABLED=1

node ci/stub-api.mjs &
STUB_PID=$!

trap 'kill "$STUB_PID" 2>/dev/null || true' EXIT

READY=false

for i in 1 2 3 4 5 6 7 8 9 10; do
    if node -e "
        fetch('http://127.0.0.1:4000/')
            .then(() => process.exit(0))
            .catch(() => process.exit(1))
    "; then
        READY=true
        break
    fi

    sleep 1
done

if [ "$READY" != true ]; then
    echo "[FAIL] Mock Vendure API did not start"
    exit 1
fi

VENDURE_SHOP_API_URL=http://127.0.0.1:4000/shop-api \
VENDURE_CHANNEL_TOKEN=__default_channel__ \
REVALIDATION_SECRET=build-only \
npm run build

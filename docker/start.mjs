// Container entrypoint: starts the Next.js server, then refreshes the caches
// that `next build` filled from the stub Shop API (see ci/stub-api.mjs).
//
// Why every container does this for itself:
//   - The image ships pages prerendered with stub data (an empty collection
//     menu), and they keep serving that data until the cache entries expire.
//   - Each container has its own cache, so a single call to /api/revalidate
//     (for example through the Kubernetes Service) only fixes one pod. New pods
//     from restarts or HPA scale-ups would start with the stub data again.
//
// The revalidated tags are locale-only, so this needs no backend: it only
// marks the entries stale, and the first real request fetches fresh data.
import {spawn} from 'node:child_process';

const PORT = process.env.PORT || '3001';
// Next.js listens on HOSTNAME. Kubernetes sets HOSTNAME to the pod name, which
// resolves to the pod IP, so call the server on that name unless it is 0.0.0.0.
const HOST = !process.env.HOSTNAME || process.env.HOSTNAME === '0.0.0.0'
    ? '127.0.0.1'
    : process.env.HOSTNAME;
// Tags whose data comes from the stub during the build (see TAG_RULES in
// src/platform/revalidation/handler.ts)
const STUB_TAGS = ['collections', 'navbar-collections', 'mobile-nav', 'footer'];
const MAX_ATTEMPTS = 60;
const RETRY_DELAY_MS = 500;

const server = spawn(process.execPath, ['server.js'], {stdio: 'inherit'});

// This script runs as PID 1, so it receives the stop signal from Kubernetes
// (or `docker stop`) and must pass it on for the server to shut down cleanly
for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => server.kill(signal));
}
server.on('exit', (code, signal) => {
    const stoppedOnRequest = signal === 'SIGTERM' || signal === 'SIGINT';
    process.exit(code ?? (stoppedOnRequest ? 0 : 1));
});

async function refreshStubCaches() {
    const secret = process.env.REVALIDATION_SECRET;
    if (!secret) {
        console.warn('warm-cache: REVALIDATION_SECRET is not set; pages keep their build-time data');
        return;
    }

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let response;
        try {
            response = await fetch(`http://${HOST}:${PORT}/api/revalidate`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${secret}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({tags: STUB_TAGS}),
            });
        } catch {
            // The server is not listening yet: wait and try again
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
            continue;
        }

        // 200 means every tag was refreshed; 207 means some were not (for example
        // a tag renamed in a starter upgrade). Retrying will not help either way,
        // so log the problem and leave the server running.
        if (response.status === 200) {
            console.log(`warm-cache: refreshed build-time caches (${STUB_TAGS.join(', ')})`);
        } else {
            console.error(`warm-cache: /api/revalidate returned ${response.status}: ${await response.text()}`);
        }
        return;
    }

    console.error(`warm-cache: server did not answer on ${HOST}:${PORT}; pages keep their build-time data`);
}

refreshStubCaches();

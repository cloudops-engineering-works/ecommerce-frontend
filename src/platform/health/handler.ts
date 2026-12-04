import {connection} from 'next/server';

/**
 * Health endpoint for the Kubernetes liveness and readiness probes, served at
 * /api/health (src/app/api/health/route.ts only re-exports it, like every
 * route file in src/app).
 *
 * It only shows that the Next.js server is up and handling requests. It does
 * not call the Vendure backend on purpose: if the backend is down, restarting
 * healthy frontend pods would not help. /api is outside the locale proxy, so
 * probes get a direct 200 instead of the 307 redirect that `/` returns.
 */
export async function GET() {
    // Run on every request instead of being prerendered at build time, so a
    // 200 means the server really handled the request
    await connection();

    return Response.json(
        {status: 'ok'},
        {headers: {'Cache-Control': 'no-store'}},
    );
}

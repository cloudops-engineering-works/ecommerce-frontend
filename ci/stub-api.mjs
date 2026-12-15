// Stub Vendure Shop API used ONLY while building the Docker image.
//
// With Cache Components, `next build` prerenders pages and runs the `use cache`
// functions that call the Shop API. The image build has no backend to talk to,
// so this server answers the few operations the build makes with minimal data.
// Each container replaces it with real data when it starts (docker/start.mjs
// calls the /api/revalidate endpoint).
//
// Unknown operations return a GraphQL error on purpose, so that a new API
// dependency fails the build loudly instead of being baked in silently.
import {createServer} from 'node:http';

const PORT = Number(process.env.STUB_API_PORT || 4000);

const handlers = {
    GetTopCollections: () => ({collections: {items: []}}),
    GetActiveChannel: () => ({
        activeChannel: {
            id: '1',
            code: '__default_channel__',
            defaultLanguageCode: 'en',
            availableLanguageCodes: ['en'],
            defaultCurrencyCode: 'USD',
            availableCurrencyCodes: ['USD'],
        },
    }),
};

createServer((req, res) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
        let operation = 'unknown';
        try {
            const {query} = JSON.parse(body);
            operation = /(?:query|mutation)\s+(\w+)/.exec(query)?.[1] ?? 'unknown';
        } catch {
            // not JSON: leave the operation as "unknown"
        }
        console.log(`stub-api: ${operation}`);
        const handler = handlers[operation];
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(
            handler
                ? {data: handler()}
                : {errors: [{message: `stub-api: no handler for operation "${operation}"`}]},
        ));
    });
}).listen(PORT, '127.0.0.1', () => console.log(`stub-api listening on port ${PORT}`));
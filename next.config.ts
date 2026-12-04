import {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/site/i18n/request.ts');

type RemotePattern = {protocol: 'http' | 'https'; hostname: string; port: string; pathname: string};

/**
 * Where product images come from in a deployed environment.
 *
 * Vendure builds every image URL from the backend's `assetUrlPrefix`, and
 * Next.js only optimizes images from the hosts listed in `remotePatterns`.
 * This config is fixed when the image is built, so the value comes from
 * build arguments (see the Dockerfile and the CI workflow):
 *   - VENDURE_ASSET_URL: the backend's assetUrlPrefix when it is on its own
 *     domain, e.g. https://api.staging.example.com/assets/
 *   - not set: the backend's /assets/ path is served on the storefront's own
 *     domain (NEXT_PUBLIC_SITE_URL), routed there by the ingress
 * Only that path is allowed, so the image optimizer cannot be used to fetch
 * anything else from the host.
 */
function vendureAssetPattern(): RemotePattern | undefined {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const assetUrl = process.env.VENDURE_ASSET_URL || (siteUrl ? new URL('/assets/', siteUrl).href : undefined);
    if (!assetUrl) {
        return undefined;
    }

    const url = new URL(assetUrl);
    return {
        protocol: url.protocol === 'http:' ? 'http' : 'https',
        hostname: url.hostname,
        port: url.port,
        pathname: `${url.pathname.replace(/\/?$/, '/')}**`,
    };
}

const assetPattern = vendureAssetPattern();

const nextConfig: NextConfig = {
    output: 'standalone',
    cacheComponents: true,
    images: {
        // Lets `next dev` show images from a Vendure instance on localhost or a
        // private IP. Production builds turn it off: letting the server fetch
        // from private addresses there is a security risk (SSRF).
        dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production',
        remotePatterns: [
            ...(assetPattern ? [assetPattern] : []),
            {
                hostname: 'readonlydemo.vendure.io',
            },
            {
                hostname: 'demo.vendure.io'
            },
            {
                hostname: 'localhost'
            }
        ],
    }
};

export default withNextIntl(nextConfig);

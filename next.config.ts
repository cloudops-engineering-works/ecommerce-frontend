import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin(
    './src/site/i18n/request.ts',
);

const nextConfig: NextConfig = {
    output: 'standalone',
    cacheComponents: true,

    cacheLife: {
        catalog: {
            stale: 30,
            revalidate: 60,
            expire: 120,
        },
    },
    poweredByHeader: false,

    images: {
        unoptimized: true,
        dangerouslyAllowLocalIP: false,
    },
};

export default withNextIntl(nextConfig);

export function getVendureApiUrl(): URL {
    const value = process.env.VENDURE_SHOP_API_URL;

    if (!value) {
        throw new Error(
            'VENDURE_SHOP_API_URL is required',
        );
    }

    const url = new URL(value);

    if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Invalid Vendure API protocol');
    }

    if (url.username || url.password) {
        throw new Error(
            'Credentials must not be embedded in the API URL',
        );
    }

    return url;
}

export function getVendureRequestTimeout(): number {
    const timeout = Number(
        process.env.VENDURE_REQUEST_TIMEOUT_MS || 10000,
    );

    if (
        !Number.isInteger(timeout) ||
        timeout < 1000 ||
        timeout > 60000
    ) {
        throw new Error(
            'Invalid VENDURE_REQUEST_TIMEOUT_MS',
        );
    }

    return timeout;
}

export function getVendureChannelToken(): string {
    return process.env.VENDURE_CHANNEL_TOKEN ||
        '__default_channel__';
}

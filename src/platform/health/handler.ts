import {connection, NextResponse} from 'next/server';

import {
    getVendureApiUrl,
    getVendureChannelToken,
} from '@/platform/vendure/runtime-config';

const headers = {
    'Cache-Control': 'no-store',
};

export async function liveness() {
    await connection();
    return NextResponse.json(
        {status: 'ok'},
        {headers},
    );
}

export async function readiness() {
    await connection();
    try {
        const response = await fetch(
            getVendureApiUrl(),
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    [process.env.VENDURE_CHANNEL_TOKEN_HEADER ||
                        'vendure-token']: getVendureChannelToken(),
                },
                body: JSON.stringify({
                    query: '{ activeChannel { code } }',
                }),
                cache: 'no-store',
                signal: AbortSignal.timeout(3000),
            },
        );

        if (!response.ok) {
            throw new Error('Backend unavailable');
        }

        const result = await response.json();

        if (
            result.errors?.length ||
            !result.data?.activeChannel?.code
        ) {
            throw new Error('Invalid backend response');
        }

        return NextResponse.json(
            {status: 'ok'},
            {headers},
        );
    } catch {
        return NextResponse.json(
            {status: 'unavailable'},
            {status: 503, headers},
        );
    }
}

export const GET = liveness;

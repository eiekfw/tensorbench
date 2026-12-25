import { NextRequest, NextResponse } from 'next/server';
import { fetchLiveSubtensorData, normalizeNetworkParam } from '@/lib/subtensor-client';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const network = normalizeNetworkParam(searchParams.get('network'));
  const refresh = searchParams.get('refresh') === '1';

  try {
    const data = await fetchLiveSubtensorData(network, refresh);
    return NextResponse.json(
      {
        status: 'live',
        meta: data.meta,
        count: data.subnets.length,
        subnets: data.subnets,
      },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        error: err instanceof Error ? err.message : 'Failed to query Subtensor RPC',
        network,
      },
      { status: 503 }
    );
  }
}

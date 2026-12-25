import { NextRequest, NextResponse } from 'next/server';
import { fetchLiveSubtensorData, normalizeNetworkParam } from '@/lib/subtensor-client';
import { runSubnetAudit } from '@/lib/linter-engine';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ netuid: string }> }
) {
  const { netuid: netuidParam } = await context.params;
  const netuid = Number(netuidParam);
  if (!Number.isInteger(netuid) || netuid < 1 || netuid > 65535) {
    return NextResponse.json(
      { status: 'error', error: 'Invalid netuid parameter.' },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const network = normalizeNetworkParam(searchParams.get('network'));

  try {
    const data = await fetchLiveSubtensorData(network);
    const subnet = data.subnets.find((s) => s.netuid === netuid);
    if (!subnet) {
      return NextResponse.json(
        { status: 'error', error: `Subnet ${netuid} not found on ${data.meta.label}.` },
        { status: 404 }
      );
    }

    const audit = runSubnetAudit(subnet, network, data.meta.blockNumber);
    return NextResponse.json({
      status: 'live',
      meta: data.meta,
      audit,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        error: err instanceof Error ? err.message : 'Failed to run live audit',
      },
      { status: 503 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { fetchLiveSubtensorData, normalizeNetworkParam } from '@/lib/subtensor-client';
import { runSubnetAudit } from '@/lib/linter-engine';
import { generateDeveloperArtifacts } from '@/lib/codegen-engine';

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
      { status: 'error', error: 'Invalid netuid parameter (expected integer >= 1).' },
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
        {
          status: 'error',
          error: `Subnet ${netuid} was not found among active dTAO subnets on ${data.meta.label}.`,
          meta: data.meta,
        },
        { status: 404 }
      );
    }

    const audit = runSubnetAudit(subnet, network, data.meta.blockNumber);
    const artifacts = generateDeveloperArtifacts(subnet, data.meta, audit);

    return NextResponse.json({
      status: 'live',
      meta: data.meta,
      subnet,
      audit,
      artifacts,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        error: err instanceof Error ? err.message : 'Failed to query Subtensor RPC',
      },
      { status: 503 }
    );
  }
}

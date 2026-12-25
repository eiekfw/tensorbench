import { NextRequest, NextResponse } from 'next/server';
import { convertBittensorAddress } from '@/lib/address-codec';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const address = searchParams.get('address') ?? '';
  if (!address.trim()) {
    return NextResponse.json(
      { status: 'error', error: 'Missing required ?address= query parameter.' },
      { status: 400 }
    );
  }

  const result = convertBittensorAddress(address);
  return NextResponse.json(result, { status: result.valid ? 200 : 422 });
}

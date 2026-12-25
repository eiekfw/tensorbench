import { TensorBenchApp } from '@/components/TensorBenchApp';
import type { NetworkId } from '@/lib/types';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ network?: string; netuid?: string; tab?: string }>;
}) {
  const sp = await searchParams;
  const initialNetwork: NetworkId = sp.network === 'test' ? 'test' : 'finney';
  const parsedNetuid = Number(sp.netuid);
  const initialNetuid =
    Number.isInteger(parsedNetuid) && parsedNetuid >= 1 ? parsedNetuid : 44;
  const validTabs = ['shock', 'yuma3', 'audit', 'codegen', 'api'] as const;
  type TabId = (typeof validTabs)[number];
  const initialTab: TabId = validTabs.includes(sp.tab as TabId)
    ? (sp.tab as TabId)
    : 'shock';

  return (
    <TensorBenchApp
      initialNetwork={initialNetwork}
      initialNetuid={initialNetuid}
      initialTab={initialTab}
    />
  );
}

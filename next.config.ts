import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@polkadot/api', '@polkadot/util', '@polkadot/util-crypto'],
};

export default nextConfig;

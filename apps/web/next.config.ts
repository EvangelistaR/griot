import { resolve } from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  output: 'standalone',
  outputFileTracingRoot: resolve(process.cwd(), '../..'),
};

export default nextConfig;

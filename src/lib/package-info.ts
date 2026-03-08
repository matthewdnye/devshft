import { createRequire } from 'node:module';

declare const SHFT_VERSION: string | undefined;
declare const SHFT_NAME: string | undefined;

function loadPackageInfo(): { name: string; version: string } {
  // When bundled via esbuild, these constants are injected at build time
  if (typeof SHFT_VERSION !== 'undefined' && typeof SHFT_NAME !== 'undefined') {
    return { name: SHFT_NAME, version: SHFT_VERSION };
  }

  // When running from source (tsc output), read package.json
  try {
    const require = createRequire(import.meta.url);
    const pkg = require('../../package.json');
    return { name: pkg.name, version: pkg.version };
  } catch {
    return { name: 'devshft', version: '0.0.0' };
  }
}

const _info = loadPackageInfo();

export function getPackageInfo(): { name: string; version: string } {
  return _info;
}

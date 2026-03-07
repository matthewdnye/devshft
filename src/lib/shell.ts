import type { ResolvedPersona } from './persona.js';

const MANAGED_ENV_VARS = [
  'SHFT_ACTIVE_PERSONA',
  'CLAUDE_CONFIG_DIR',
  'SHFT_GITHUB_USER',
  'SHFT_GITHUB_SSH_HOST',
  'VERCEL_TOKEN',
  'SUPABASE_ACCESS_TOKEN',
  'GWS_CONFIG_DIR',
  'GWS_SERVICE_ACCOUNT',
  'GIT_AUTHOR_NAME',
  'GIT_AUTHOR_EMAIL',
  'GIT_COMMITTER_NAME',
  'GIT_COMMITTER_EMAIL',
];

export function getManagedEnvVars(): string[] {
  return MANAGED_ENV_VARS;
}

function detectShell(): 'fish' | 'posix' {
  const shell = process.env.SHELL ?? '';
  if (shell.endsWith('/fish')) {
    return 'fish';
  }
  return 'posix';
}

function escapeShellValue(value: string): string {
  return value.replace(/'/g, "'\\''");
}

export function buildExports(resolved: ResolvedPersona): string {
  const shell = detectShell();
  const lines: string[] = [];

  for (const [key, value] of Object.entries(resolved.env)) {
    const escaped = escapeShellValue(value);
    if (shell === 'fish') {
      lines.push(`set -gx ${key} '${escaped}';`);
    } else {
      lines.push(`export ${key}='${escaped}';`);
    }
  }

  return lines.join('\n') + '\n';
}

export function buildUnsets(): string {
  const shell = detectShell();
  const lines: string[] = [];

  for (const varName of MANAGED_ENV_VARS) {
    if (shell === 'fish') {
      lines.push(`set -e ${varName};`);
    } else {
      lines.push(`unset ${varName};`);
    }
  }

  return lines.join('\n') + '\n';
}

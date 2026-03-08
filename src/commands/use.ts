import chalk from 'chalk';
import { loadConfig, getPersona } from '../lib/config.js';
import { resolvePersona } from '../lib/persona.js';
import { buildExports } from '../lib/shell.js';

function maskToken(value: string): string {
  if (value.length <= 8) return '****';
  return value.slice(0, 4) + '****' + value.slice(-4);
}

function formatToolLine(label: string, value: string): string {
  return `  ${chalk.green('+')} ${label.padEnd(14)} ${value}`;
}

export async function useCommand(
  persona: string,
  options: { export?: boolean },
): Promise<void> {
  const config = loadConfig();
  const personaConfig = getPersona(config, persona);

  let resolved;
  try {
    resolved = resolvePersona(persona, personaConfig);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to resolve persona "${persona}": ${msg}`, { cause: err });
  }

  if (options.export) {
    process.stdout.write(buildExports(resolved));
    return;
  }

  // Friendly output mode
  console.log('');
  console.log(chalk.bold(`  Switching to: ${resolved.display}`));
  console.log('');

  if (personaConfig.claude) {
    console.log(formatToolLine('Claude Code', resolved.env['CLAUDE_CONFIG_DIR']));
  }
  if (personaConfig.github) {
    const ssh = personaConfig.github.ssh_host
      ? ` (SSH: ${personaConfig.github.ssh_host})`
      : '';
    console.log(formatToolLine('GitHub', `${personaConfig.github.username}${ssh}`));
  }
  if (personaConfig.vercel) {
    console.log(formatToolLine('Vercel', maskToken(resolved.env['VERCEL_TOKEN'] ?? '')));
  }
  if (personaConfig.supabase) {
    console.log(formatToolLine('Supabase', maskToken(resolved.env['SUPABASE_ACCESS_TOKEN'] ?? '')));
  }
  if (personaConfig.google_workspace) {
    const val = resolved.env['GWS_CONFIG_DIR'] ?? resolved.env['GWS_SERVICE_ACCOUNT'] ?? 'configured';
    console.log(formatToolLine('Google WS', val));
  }
  if (personaConfig.git) {
    console.log(formatToolLine('git identity', `${personaConfig.git.name} <${personaConfig.git.email}>`));
  }

  console.log('');
  console.log(chalk.bold(`  Now operating as: ${resolved.display}`));
  console.log('');
  console.log(chalk.dim('  This terminal session only. Other sessions unaffected.'));
  console.log('');
}

import chalk from 'chalk';
import { loadConfig, getActivePersonaName } from '../lib/config.js';

const TOOL_NAMES = ['claude', 'github', 'vercel', 'supabase', 'google_workspace'] as const;
const TOOL_LABELS: Record<string, string> = {
  claude: 'Claude',
  github: 'GitHub',
  vercel: 'Vercel',
  supabase: 'Supabase',
  google_workspace: 'Google',
};

export async function listCommand(
  options: { json?: boolean },
): Promise<void> {
  const config = loadConfig();
  const activeName = getActivePersonaName();

  if (options.json) {
    const personas = Object.entries(config.personas).map(([name, p]) => ({
      name,
      display: p.display,
      type: p.type,
      active: name === activeName,
      tools: TOOL_NAMES.filter(t => p[t] !== undefined),
    }));
    console.log(JSON.stringify(personas, null, 2));
    return;
  }

  console.log('');
  console.log(chalk.bold('  SHFT Personas'));
  console.log('');

  for (const [name, persona] of Object.entries(config.personas)) {
    const isActive = name === activeName;
    const marker = isActive ? chalk.green('*') : ' ';
    const paddedName = name.padEnd(10);
    const nameStr = isActive ? chalk.bold(paddedName) : paddedName;
    const typeLabel = `[${persona.type}]`;

    const tools = TOOL_NAMES
      .filter(t => persona[t] !== undefined)
      .map(t => TOOL_LABELS[t])
      .join(' ');

    console.log(
      `  ${marker} ${nameStr} ${persona.display.padEnd(30)} ${chalk.dim(typeLabel.padEnd(12))} ${chalk.dim(tools)}`
    );
  }

  console.log('');
  console.log(chalk.dim('  Run: shft use [name]'));
  console.log('');
}

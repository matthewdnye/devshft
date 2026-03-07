import chalk from 'chalk';
import { buildUnsets, getManagedEnvVars } from '../lib/shell.js';
import { getActivePersonaName } from '../lib/config.js';

export async function offCommand(
  options: { export?: boolean },
): Promise<void> {
  if (options.export) {
    process.stdout.write(buildUnsets());
    return;
  }

  const active = getActivePersonaName();
  if (!active) {
    console.log(chalk.dim('  No SHFT persona active in this session.'));
    return;
  }

  console.log('');
  console.log(chalk.bold(`  Deactivating persona: ${active}`));
  console.log('');

  const setVars = getManagedEnvVars().filter(v => process.env[v] !== undefined);
  for (const varName of setVars) {
    console.log(`  ${chalk.red('-')} ${varName}`);
  }

  console.log('');
  console.log(chalk.dim('  Run with shell wrapper to actually unset: eval "$(shft off --export)"'));
  console.log('');
}

import chalk from 'chalk';
import { loadConfig, getPersona } from '../lib/config.js';

export async function useCommand(
  persona: string,
  options: { export?: boolean },
): Promise<void> {
  const config = loadConfig();
  getPersona(config, persona); // validates persona exists

  // TODO(matt): Full implementation in Phase 1 (#8)
  if (options.export) {
    // stdout: only export statements
    process.stderr.write(chalk.yellow('shft use --export not yet implemented\n'));
  } else {
    console.log(chalk.yellow('shft use not yet implemented'));
  }
}

import { execSync } from 'node:child_process';
import chalk from 'chalk';
import { loadConfig, getActivePersonaName, configExists } from '../lib/config.js';
import { getManagedEnvVars } from '../lib/shell.js';

function getGitConfig(key: string): string | undefined {
  try {
    return execSync(`git config --global ${key}`, { encoding: 'utf-8' }).trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function statusCommand(
  options: { json?: boolean },
): Promise<void> {
  const activeName = getActivePersonaName();
  const managedVars = getManagedEnvVars();
  const gitName = getGitConfig('user.name');
  const gitEmail = getGitConfig('user.email');

  const envState: Record<string, string | undefined> = {};
  for (const varName of managedVars) {
    envState[varName] = process.env[varName];
  }

  if (options.json) {
    console.log(JSON.stringify({
      active_persona: activeName ?? null,
      env: envState,
      git_config: { name: gitName ?? null, email: gitEmail ?? null },
    }, null, 2));
    return;
  }

  console.log('');
  console.log(chalk.bold('  SHFT Session Status'));
  console.log('');

  if (activeName) {
    console.log(`  Active persona: ${chalk.bold.green(activeName)}`);
    if (configExists()) {
      try {
        const config = loadConfig();
        const persona = config.personas[activeName];
        if (persona) {
          console.log(`  Display:        ${persona.display}`);
          console.log(`  Type:           ${persona.type}`);
        }
      } catch {
        // Config unreadable — still show env state
      }
    }
  } else {
    console.log(chalk.dim('  No persona active in this session.'));
  }

  console.log('');
  console.log(chalk.bold('  Environment Variables'));
  console.log('');

  for (const varName of managedVars) {
    const value = process.env[varName];
    if (value !== undefined) {
      const display = varName.includes('TOKEN') || varName.includes('ACCESS')
        ? value.slice(0, 4) + '****'
        : value;
      console.log(`  ${chalk.green('+')} ${varName.padEnd(28)} ${display}`);
    } else {
      console.log(`  ${chalk.dim('-')} ${chalk.dim(varName)}`);
    }
  }

  console.log('');
  console.log(chalk.bold('  Git Config (global)'));
  console.log('');
  console.log(`  user.name:  ${gitName ?? chalk.dim('not set')}`);
  console.log(`  user.email: ${gitEmail ?? chalk.dim('not set')}`);
  console.log('');
}

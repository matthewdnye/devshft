import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import chalk from 'chalk';
import { input, select, confirm } from '@inquirer/prompts';
import {
  configExists,
  getConfigDir,
  getConfigPath,
  saveConfig,
  loadConfig,
} from '../lib/config.js';
import { writeSSHConfig } from '../lib/ssh.js';
import { validateConfig } from '../lib/validate.js';
import { gatherPersona } from './new.js';
import type { ShftConfig } from '../types/index.js';

const SHELL_INIT_FILE = path.join(getConfigDir(), 'shell-init.sh');

const SHELL_INIT_CONTENT = `# SHFT shell integration
# Source this in your .zshrc/.bashrc:
# source ~/.shft/shell-init.sh

shft() {
  if [ "$1" = "use" ] && [ -n "$2" ]; then
    eval "$(command shft use "\${@:2}" --export)"
  elif [ "$1" = "off" ]; then
    eval "$(command shft off --export)"
  else
    command shft "$@"
  fi
}
`;

function detectRcFile(): string | undefined {
  const shell = process.env.SHELL ?? '';
  if (shell.endsWith('/zsh')) return path.join(os.homedir(), '.zshrc');
  if (shell.endsWith('/bash')) {
    const profile = path.join(os.homedir(), '.bash_profile');
    const bashrc = path.join(os.homedir(), '.bashrc');
    return fs.existsSync(profile) ? profile : bashrc;
  }
  return undefined;
}

export async function initCommand(): Promise<void> {
  console.log('');
  console.log(chalk.bold('  SHFT — Developer Identity Orchestration'));
  console.log(chalk.dim('  Configure your personas to switch identities per terminal session.'));
  console.log('');

  if (configExists()) {
    const overwrite = await confirm({
      message: 'Config already exists at ~/.shft/config.yaml. Overwrite?',
      default: false,
    });
    if (!overwrite) {
      console.log(chalk.dim('  Keeping existing config. Use "shft new" to add a persona.'));
      return;
    }
  }

  const { name, persona } = await gatherPersona();

  const config: ShftConfig = {
    version: 1,
    personas: { [name]: persona },
  };

  saveConfig(config);
  console.log('');
  console.log(chalk.green(`  Config written to ${getConfigPath()}`));

  // SSH config
  if (persona.github?.ssh_host && persona.github?.ssh_key) {
    const writeSSH = await confirm({
      message: 'Write SSH config entries for GitHub?',
      default: true,
    });
    if (writeSSH) {
      const result = writeSSHConfig(config);
      console.log(chalk.green(`  SSH config updated (${result.written} entries)`));
    }
  }

  // Validation warnings
  const validation = validateConfig(config);
  if (validation.warnings.length > 0) {
    console.log('');
    console.log(chalk.yellow('  Warnings:'));
    for (const w of validation.warnings) {
      console.log(chalk.yellow(`    ${w}`));
    }
  }

  // Shell init
  writeShellInit();

  const rcFile = detectRcFile();
  if (rcFile) {
    const addSource = await confirm({
      message: `Add shell integration to ${path.basename(rcFile)}?`,
      default: true,
    });
    if (addSource) {
      const sourceLine = `\n# SHFT identity orchestration\nsource ~/.shft/shell-init.sh\n`;
      const existing = fs.existsSync(rcFile) ? fs.readFileSync(rcFile, 'utf-8') : '';
      if (existing.includes('source ~/.shft/shell-init.sh')) {
        console.log(chalk.dim('  Shell integration already in rc file.'));
      } else {
        fs.appendFileSync(rcFile, sourceLine);
        console.log(chalk.green(`  Added to ${rcFile}`));
      }
    }
  }

  console.log('');
  console.log(chalk.bold('  Setup complete!'));
  console.log('');
  console.log(`  Restart your shell, then run: ${chalk.cyan(`shft use ${name}`)}`);
  console.log('');
}

function writeShellInit(): void {
  const dir = getConfigDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  fs.writeFileSync(SHELL_INIT_FILE, SHELL_INIT_CONTENT, { mode: 0o644 });
}

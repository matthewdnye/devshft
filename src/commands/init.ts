import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import chalk from 'chalk';
import { confirm } from '@inquirer/prompts';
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
const FISH_INIT_FILE = path.join(getConfigDir(), 'shell-init.fish');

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

const FISH_INIT_CONTENT = `# SHFT shell integration for fish
# Source this in your config.fish:
# source ~/.shft/shell-init.fish

function shft
    if test "$argv[1]" = "use" -a (count $argv) -ge 2
        command shft use $argv[2..] --export | source
        if test $pipestatus[1] -ne 0
            return 1
        end
    else if test "$argv[1]" = "off"
        command shft off --export | source
        if test $pipestatus[1] -ne 0
            return 1
        end
    else
        command shft $argv
    end
end
`;

interface DetectedShell {
  rcFile: string;
  type: 'bash' | 'zsh' | 'fish';
}

function detectShell(): DetectedShell | undefined {
  const shell = process.env.SHELL ?? '';
  if (shell.endsWith('/zsh')) return { rcFile: path.join(os.homedir(), '.zshrc'), type: 'zsh' };
  if (shell.endsWith('/bash')) {
    const profile = path.join(os.homedir(), '.bash_profile');
    const bashrc = path.join(os.homedir(), '.bashrc');
    return { rcFile: fs.existsSync(profile) ? profile : bashrc, type: 'bash' };
  }
  if (shell.endsWith('/fish')) {
    const fishConfig = path.join(os.homedir(), '.config', 'fish', 'config.fish');
    return { rcFile: fishConfig, type: 'fish' };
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

  // SSH config — auto-write, turnkey
  if (persona.github?.ssh_host && persona.github?.ssh_key) {
    const result = writeSSHConfig(config);
    console.log(chalk.green(`  SSH config updated (${result.written} entries)`));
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

  const detected = detectShell();
  if (detected) {
    const addSource = await confirm({
      message: `Add shell integration to ${path.basename(detected.rcFile)}?`,
      default: true,
    });
    if (addSource) {
      const initFile = detected.type === 'fish' ? 'shell-init.fish' : 'shell-init.sh';
      const shftDir = getConfigDir();
      const sourcePath = detected.type === 'fish' ? `${shftDir}/${initFile}` : `~/.shft/${initFile}`;
      const sourceLine = `\n# SHFT identity orchestration\nsource ${sourcePath}\n`;
      const existing = fs.existsSync(detected.rcFile) ? fs.readFileSync(detected.rcFile, 'utf-8') : '';
      if (existing.includes(`source ${sourcePath}`) || existing.includes(`source ~/.shft/${initFile}`)) {
        console.log(chalk.dim('  Shell integration already in rc file.'));
      } else {
        // Ensure parent directory exists (fish config.fish may not exist yet)
        const rcDir = path.dirname(detected.rcFile);
        if (!fs.existsSync(rcDir)) {
          fs.mkdirSync(rcDir, { recursive: true, mode: 0o700 });
        }
        fs.appendFileSync(detected.rcFile, sourceLine);
        console.log(chalk.green(`  Added to ${detected.rcFile}`));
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
  fs.writeFileSync(FISH_INIT_FILE, FISH_INIT_CONTENT, { mode: 0o644 });
}

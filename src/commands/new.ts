import chalk from 'chalk';
import { input, select, confirm } from '@inquirer/prompts';
import { configExists, loadConfig, saveConfig, getConfigPath } from '../lib/config.js';
import { writeSSHConfig } from '../lib/ssh.js';
import { validateConfig } from '../lib/validate.js';
import type { Persona } from '../types/index.js';

export interface GatheredPersona {
  name: string;
  persona: Persona;
}

export async function gatherPersona(suggestedName?: string): Promise<GatheredPersona> {
  const name = suggestedName ?? await input({
    message: 'Persona short name (e.g. matt, gwen):',
    validate: (v) => /^[a-z0-9_-]+$/.test(v) || 'Use lowercase letters, numbers, hyphens, underscores',
  });

  const display = await input({
    message: 'Display name (e.g. Matt Nye — Principal):',
  });

  const type = await select({
    message: 'Persona type:',
    choices: [
      { value: 'human' as const, name: 'human — A real person' },
      { value: 'ai-agent' as const, name: 'ai-agent — An AI assistant' },
      { value: 'entity' as const, name: 'entity — A company or org' },
    ],
  });

  const persona: Persona = { display, type };

  // Claude
  if (await confirm({ message: 'Configure Claude Code?', default: true })) {
    const configDir = await input({
      message: 'Claude config directory:',
      default: `~/.claude-${name}`,
    });
    persona.claude = { config_dir: configDir };
  }

  // GitHub
  if (await confirm({ message: 'Configure GitHub?', default: true })) {
    const username = await input({ message: 'GitHub username:' });
    persona.github = { username };

    if (await confirm({ message: 'Configure SSH key for GitHub?', default: true })) {
      persona.github.ssh_host = await input({
        message: 'SSH host alias:',
        default: `github-${name}`,
      });
      persona.github.ssh_key = await input({
        message: 'SSH private key path:',
        default: `~/.ssh/id_${name}`,
      });
    }
  }

  // Vercel
  if (await confirm({ message: 'Configure Vercel?', default: false })) {
    const token = await input({ message: 'Vercel token (or ${ENV_VAR}):' });
    persona.vercel = { token };
  }

  // Supabase
  if (await confirm({ message: 'Configure Supabase?', default: false })) {
    const token = await input({ message: 'Supabase access token (or ${ENV_VAR}):' });
    persona.supabase = { token };
  }

  // Google Workspace
  if (await confirm({ message: 'Configure Google Workspace?', default: false })) {
    const gwsType = await select({
      message: 'Google Workspace auth type:',
      choices: [
        { value: 'config_dir', name: 'Config directory' },
        { value: 'service_account', name: 'Service account JSON' },
      ],
    });
    if (gwsType === 'config_dir') {
      const dir = await input({
        message: 'Config directory path:',
        default: `~/.config/gws-${name}`,
      });
      persona.google_workspace = { config_dir: dir };
    } else {
      const sa = await input({ message: 'Service account JSON path:' });
      persona.google_workspace = { service_account: sa };
    }
  }

  // Git identity
  if (await confirm({ message: 'Configure git identity?', default: true })) {
    const gitName = await input({ message: 'Git author name:' });
    const gitEmail = await input({ message: 'Git author email:' });
    persona.git = { name: gitName, email: gitEmail };
  }

  return { name, persona };
}

export async function newCommand(personaName: string): Promise<void> {
  if (!configExists()) {
    console.log(chalk.yellow('  No config found. Run "shft init" first.'));
    return;
  }

  const config = loadConfig();

  if (config.personas[personaName]) {
    const overwrite = await confirm({
      message: `Persona "${personaName}" already exists. Overwrite?`,
      default: false,
    });
    if (!overwrite) return;
  }

  const { persona } = await gatherPersona(personaName);
  config.personas[personaName] = persona;
  saveConfig(config);

  console.log('');
  console.log(chalk.green(`  Persona "${personaName}" added to ${getConfigPath()}`));

  if (persona.github?.ssh_host && persona.github?.ssh_key) {
    const writeSSH = await confirm({
      message: 'Update SSH config?',
      default: true,
    });
    if (writeSSH) {
      const result = writeSSHConfig(config);
      console.log(chalk.green(`  SSH config updated (${result.written} entries)`));
    }
  }

  const validation = validateConfig(config);
  if (validation.warnings.length > 0) {
    console.log('');
    console.log(chalk.yellow('  Warnings:'));
    for (const w of validation.warnings) {
      console.log(chalk.yellow(`    ${w}`));
    }
  }

  console.log('');
  console.log(`  Try it: ${chalk.cyan(`shft use ${personaName}`)}`);
  console.log('');
}

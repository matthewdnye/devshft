import fs from 'node:fs';
import chalk from 'chalk';
import { input, select, confirm } from '@inquirer/prompts';
import { configExists, loadConfig, saveConfig, getConfigPath } from '../lib/config.js';
import { writeSSHConfig } from '../lib/ssh.js';
import { validateConfig } from '../lib/validate.js';
import { provisionPersona, getInstanceDir } from '../lib/provision.js';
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

  // Determine which tools to provision
  const useClaude = await confirm({ message: 'Configure Claude Code?', default: true });
  const useGitHub = await confirm({ message: 'Configure GitHub?', default: true });
  const useVercel = await confirm({ message: 'Configure Vercel?', default: false });
  const useSupabase = await confirm({ message: 'Configure Supabase?', default: false });
  const useGWS = await confirm({ message: 'Configure Google Workspace?', default: false });
  const useGit = await confirm({ message: 'Configure git identity?', default: true });

  // Auto-provision resources
  console.log('');
  console.log(chalk.dim('  Provisioning resources...'));

  const provisioned = provisionPersona(name, {
    claude: useClaude,
    github: useGitHub,
    googleWorkspace: useGWS,
  });

  // Claude — auto-provisioned
  if (useClaude && provisioned.claudeDir) {
    persona.claude = { config_dir: provisioned.claudeDir };
    console.log(chalk.green(`  + Claude instance: ${provisioned.claudeDir}`));
  }

  // GitHub — auto-provisioned SSH key
  if (useGitHub) {
    const username = await input({ message: 'GitHub username:' });
    persona.github = {
      username,
      ssh_host: `github-${name}`,
      ssh_key: provisioned.sshKeyPath ?? `~/.ssh/id_${name}`,
    };

    if (provisioned.sshKeyPath) {
      console.log(chalk.green(`  + SSH key: ${provisioned.sshKeyPath}`));
      if (provisioned.sshPubKeyPath) {
        const pubKey = fs.readFileSync(provisioned.sshPubKeyPath, 'utf-8').trim();
        console.log('');
        console.log(chalk.bold('  Add this public key to GitHub:'));
        console.log(chalk.cyan(`  ${pubKey}`));
        console.log(chalk.dim(`  https://github.com/settings/ssh/new`));
        console.log('');
      }
    } else {
      console.log(chalk.yellow(`  ! SSH key not generated — create manually: ssh-keygen -t ed25519 -f ~/.ssh/id_${name}`));
    }
  }

  // Vercel
  if (useVercel) {
    const token = await input({ message: 'Vercel token (or ${ENV_VAR}):' });
    persona.vercel = { token };
  }

  // Supabase
  if (useSupabase) {
    const token = await input({ message: 'Supabase access token (or ${ENV_VAR}):' });
    persona.supabase = { token };
  }

  // Google Workspace — auto-provisioned dir
  if (useGWS) {
    const gwsType = await select({
      message: 'Google Workspace auth type:',
      choices: [
        { value: 'config_dir', name: 'Config directory' },
        { value: 'service_account', name: 'Service account JSON' },
      ],
    });
    if (gwsType === 'config_dir') {
      persona.google_workspace = { config_dir: provisioned.gwsDir ?? `~/.config/gws-${name}` };
      if (provisioned.gwsDir) {
        console.log(chalk.green(`  + GWS config: ${provisioned.gwsDir}`));
      }
    } else {
      const sa = await input({ message: 'Service account JSON path:' });
      persona.google_workspace = { service_account: sa };
    }
  }

  // Git identity
  if (useGit) {
    const gitName = await input({ message: 'Git author name:' });
    const gitEmail = await input({ message: 'Git author email:' });
    persona.git = { name: gitName, email: gitEmail };
  }

  // Report warnings
  for (const w of provisioned.warnings) {
    console.log(chalk.yellow(`  ! ${w}`));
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
    const result = writeSSHConfig(config);
    console.log(chalk.green(`  SSH config updated (${result.written} entries)`));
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

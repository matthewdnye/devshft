import { expandTilde } from './config.js';
import type { Persona } from '../types/index.js';

const ENV_VAR_PATTERN = /^\$\{([^}]+)\}$/;
const OP_PATTERN = /^op:\/\//;

export function resolveTokenValue(value: string): string {
  if (OP_PATTERN.test(value)) {
    throw new Error(
      `1Password op:// references are not yet supported.\n` +
      `Use plain strings or \${ENV_VAR} syntax instead.\n` +
      `1Password support is planned for a future version.`
    );
  }

  const envMatch = value.match(ENV_VAR_PATTERN);
  if (envMatch) {
    const varName = envMatch[1];
    const resolved = process.env[varName];
    if (resolved === undefined) {
      throw new Error(
        `Environment variable "${varName}" is not set.\n` +
        `Set it in your shell or .env file before running shft.`
      );
    }
    return resolved;
  }

  return value;
}

export function resolvePathValue(value: string): string {
  return expandTilde(resolveTokenValue(value));
}

export interface ResolvedPersona {
  name: string;
  display: string;
  type: 'human' | 'ai-agent' | 'entity';
  color?: string;
  env: Record<string, string>;
}

export function resolvePersona(name: string, persona: Persona): ResolvedPersona {
  const env: Record<string, string> = {};

  env['SHFT_ACTIVE_PERSONA'] = name;

  if (persona.claude) {
    env['CLAUDE_CONFIG_DIR'] = resolvePathValue(persona.claude.config_dir);
  }

  if (persona.github) {
    env['SHFT_GITHUB_USER'] = resolveTokenValue(persona.github.username);
    if (persona.github.ssh_host) {
      env['SHFT_GITHUB_SSH_HOST'] = resolveTokenValue(persona.github.ssh_host);
    }
  }

  if (persona.vercel) {
    env['VERCEL_TOKEN'] = resolveTokenValue(persona.vercel.token);
  }

  if (persona.supabase) {
    env['SUPABASE_ACCESS_TOKEN'] = resolveTokenValue(persona.supabase.token);
  }

  if (persona.google_workspace) {
    if (persona.google_workspace.config_dir) {
      env['GWS_CONFIG_DIR'] = resolvePathValue(persona.google_workspace.config_dir);
    }
    if (persona.google_workspace.service_account) {
      env['GWS_SERVICE_ACCOUNT'] = resolvePathValue(persona.google_workspace.service_account);
    }
  }

  if (persona.git) {
    env['GIT_AUTHOR_NAME'] = persona.git.name;
    env['GIT_AUTHOR_EMAIL'] = persona.git.email;
    env['GIT_COMMITTER_NAME'] = persona.git.name;
    env['GIT_COMMITTER_EMAIL'] = persona.git.email;
  }

  return {
    name,
    display: persona.display,
    type: persona.type,
    color: persona.color,
    env,
  };
}

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import yaml from 'js-yaml';
import { ShftConfigSchema, type ShftConfig, type Persona } from '../types/index.js';

const CONFIG_DIR = path.join(os.homedir(), '.shft');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.yaml');

export function expandTilde(filePath: string): string {
  if (filePath.startsWith('~/') || filePath === '~') {
    return path.join(os.homedir(), filePath.slice(1));
  }
  return filePath;
}

export function getConfigDir(): string {
  return CONFIG_DIR;
}

export function getConfigPath(): string {
  return CONFIG_FILE;
}

export function configExists(): boolean {
  return fs.existsSync(CONFIG_FILE);
}

export function loadConfig(): ShftConfig {
  if (!fs.existsSync(CONFIG_FILE)) {
    throw new Error(
      `Config file not found at ${CONFIG_FILE}\n` +
      `Run "shft init" to create your configuration.`
    );
  }

  const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
  const parsed = yaml.load(raw);

  const result = ShftConfigSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues
      .map(i => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(
      `Invalid config at ${CONFIG_FILE}:\n${issues}\n` +
      `Check your config file or run "shft init" to regenerate.`
    );
  }

  return result.data;
}

export function saveConfig(config: ShftConfig): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }

  const content = yaml.dump(config, {
    indent: 2,
    lineWidth: -1,
    quotingType: '"',
  });

  fs.writeFileSync(CONFIG_FILE, content, { mode: 0o600 });
}

export function getPersona(config: ShftConfig, name: string): Persona {
  const persona = config.personas[name];
  if (!persona) {
    const available = Object.keys(config.personas).join(', ');
    throw new Error(
      `Persona "${name}" not found.\n` +
      `Available personas: ${available}`
    );
  }
  return persona;
}

export function getActivePersonaName(): string | undefined {
  return process.env.SHFT_ACTIVE_PERSONA;
}

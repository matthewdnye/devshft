import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { getConfigDir } from './config.js';

const HOME = os.homedir();
const INSTANCES_DIR = path.join(getConfigDir(), 'instances');
const SHARED_DIR = path.join(getConfigDir(), 'shared');

// Directories that each Claude instance needs
const INSTANCE_DATA_DIRS = [
  '.anthropic',
  'backups',
  'cache',
  'debug',
  'file-history',
  'image-cache',
  'logs',
  'paste-cache',
  'plans',
  'projects',
  'session-env',
  'shell-snapshots',
  'tasks',
  'telemetry',
  'todos',
];

// Shared resources that get symlinked into each instance
const SHARED_SYMLINKS = [
  'agents',
  'commands',
  'hooks',
  'plugins',
  'skills',
  'settings.json',
];

export interface ProvisionResult {
  claudeDir?: string;
  sshKeyPath?: string;
  sshPubKeyPath?: string;
  gwsDir?: string;
  warnings: string[];
}

function findSourceClaudeDir(): string | undefined {
  // Check CCS shared first (user already has CCS)
  const ccsShared = path.join(HOME, '.ccs', 'shared');
  if (fs.existsSync(ccsShared)) return ccsShared;

  // Fall back to default ~/.claude
  const defaultClaude = path.join(HOME, '.claude');
  if (fs.existsSync(defaultClaude)) return defaultClaude;

  return undefined;
}

function ensureSharedDir(sourceDir: string | undefined): void {
  if (fs.existsSync(SHARED_DIR)) return;

  fs.mkdirSync(SHARED_DIR, { recursive: true, mode: 0o700 });

  if (!sourceDir) return;

  // Copy/symlink shared resources from source
  for (const name of SHARED_SYMLINKS) {
    const sourcePath = path.join(sourceDir, name);
    const targetPath = path.join(SHARED_DIR, name);

    if (fs.existsSync(sourcePath)) {
      // Resolve to real path (follows symlinks) so our symlink points to the actual target
      const realTarget = fs.realpathSync(sourcePath);
      fs.symlinkSync(realTarget, targetPath);
    }
  }
}

export function provisionClaudeInstance(personaName: string): ProvisionResult['claudeDir'] {
  const sourceDir = findSourceClaudeDir();
  ensureSharedDir(sourceDir);

  const instanceDir = path.join(INSTANCES_DIR, personaName);

  if (fs.existsSync(instanceDir)) {
    return instanceDir;
  }

  fs.mkdirSync(instanceDir, { recursive: true, mode: 0o700 });

  // Create data directories
  for (const dir of INSTANCE_DATA_DIRS) {
    const dirPath = path.join(instanceDir, dir);
    fs.mkdirSync(dirPath, { recursive: true, mode: 0o700 });
  }

  // Symlink shared resources
  for (const name of SHARED_SYMLINKS) {
    const sharedPath = path.join(SHARED_DIR, name);
    const instancePath = path.join(instanceDir, name);

    if (fs.existsSync(sharedPath) && !fs.existsSync(instancePath)) {
      fs.symlinkSync(sharedPath, instancePath);
    }
  }

  // Copy .claude.json from source if available (contains auth)
  if (sourceDir) {
    // Check for existing CCS instance .claude.json first
    const ccsInstances = path.join(HOME, '.ccs', 'instances');
    let claudeJsonSource: string | undefined;

    if (fs.existsSync(ccsInstances)) {
      // Find any instance with a .claude.json to copy auth from
      const instances = fs.readdirSync(ccsInstances);
      for (const inst of instances) {
        const jsonPath = path.join(ccsInstances, inst, '.claude.json');
        if (fs.existsSync(jsonPath)) {
          claudeJsonSource = jsonPath;
          break;
        }
      }
    }

    if (!claudeJsonSource) {
      const defaultJson = path.join(HOME, '.claude', '.claude.json');
      if (fs.existsSync(defaultJson)) {
        claudeJsonSource = defaultJson;
      }
    }

    if (claudeJsonSource) {
      const targetJson = path.join(instanceDir, '.claude.json');
      fs.copyFileSync(claudeJsonSource, targetJson);
      fs.chmodSync(targetJson, 0o600);
    }
  }

  return instanceDir;
}

export function provisionSSHKey(personaName: string): { keyPath: string; pubPath: string } | undefined {
  // Defense-in-depth: validate name before using in shell command
  if (!/^[a-z0-9_-]+$/.test(personaName)) {
    return undefined;
  }

  const keyPath = path.join(HOME, '.ssh', `id_${personaName}`);
  const pubPath = `${keyPath}.pub`;

  if (fs.existsSync(keyPath)) {
    return { keyPath, pubPath };
  }

  // Ensure ~/.ssh exists
  const sshDir = path.join(HOME, '.ssh');
  if (!fs.existsSync(sshDir)) {
    fs.mkdirSync(sshDir, { mode: 0o700 });
  }

  try {
    execFileSync(
      'ssh-keygen',
      ['-t', 'ed25519', '-C', `${personaName}@shft`, '-f', keyPath, '-N', ''],
      { stdio: 'pipe' },
    );
    return { keyPath, pubPath };
  } catch {
    return undefined;
  }
}

export function provisionGWSDir(personaName: string): string {
  const gwsDir = path.join(HOME, '.config', `gws-${personaName}`);
  if (!fs.existsSync(gwsDir)) {
    fs.mkdirSync(gwsDir, { recursive: true, mode: 0o700 });
  }
  return gwsDir;
}

export function provisionPersona(
  personaName: string,
  options: {
    claude?: boolean;
    github?: boolean;
    googleWorkspace?: boolean;
  },
): ProvisionResult {
  const result: ProvisionResult = { warnings: [] };

  if (options.claude) {
    result.claudeDir = provisionClaudeInstance(personaName);
    if (!result.claudeDir) {
      result.warnings.push('Could not provision Claude instance directory.');
    }
  }

  if (options.github) {
    const sshResult = provisionSSHKey(personaName);
    if (sshResult) {
      result.sshKeyPath = sshResult.keyPath;
      result.sshPubKeyPath = sshResult.pubPath;
    } else {
      result.warnings.push('Could not generate SSH key. Generate manually with ssh-keygen.');
    }
  }

  if (options.googleWorkspace) {
    result.gwsDir = provisionGWSDir(personaName);
  }

  return result;
}

export function getInstanceDir(personaName: string): string {
  return path.join(INSTANCES_DIR, personaName);
}

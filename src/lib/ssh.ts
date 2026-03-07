import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { expandTilde } from './config.js';
import type { ShftConfig } from '../types/index.js';

const SSH_DIR = path.join(os.homedir(), '.ssh');
const SSH_CONFIG = path.join(SSH_DIR, 'config');
const SSH_BACKUP = path.join(SSH_DIR, 'config.pre-shft');
const MARKER_START = '# --- managed by shft (start) ---';
const MARKER_END = '# --- managed by shft (end) ---';

interface SSHEntry {
  host: string;
  hostname: string;
  user: string;
  identityFile: string;
  identitiesOnly: boolean;
}

function buildSSHEntries(config: ShftConfig): SSHEntry[] {
  const entries: SSHEntry[] = [];

  for (const [name, persona] of Object.entries(config.personas)) {
    if (!persona.github?.ssh_host || !persona.github?.ssh_key) {
      continue;
    }

    entries.push({
      host: persona.github.ssh_host,
      hostname: 'github.com',
      user: 'git',
      identityFile: expandTilde(persona.github.ssh_key),
      identitiesOnly: true,
    });
  }

  return entries;
}

function renderSSHBlock(entries: SSHEntry[]): string {
  if (entries.length === 0) return '';

  const lines: string[] = [MARKER_START, ''];

  for (const entry of entries) {
    lines.push(`Host ${entry.host}`);
    lines.push(`  HostName ${entry.hostname}`);
    lines.push(`  User ${entry.user}`);
    lines.push(`  IdentityFile ${entry.identityFile}`);
    if (entry.identitiesOnly) {
      lines.push(`  IdentitiesOnly yes`);
    }
    lines.push('');
  }

  lines.push(MARKER_END);
  return lines.join('\n');
}

function stripManagedBlock(content: string): string {
  const startIdx = content.indexOf(MARKER_START);
  const endIdx = content.indexOf(MARKER_END);

  if (startIdx === -1 || endIdx === -1) {
    return content;
  }

  const before = content.slice(0, startIdx).trimEnd();
  const after = content.slice(endIdx + MARKER_END.length).trimStart();

  if (before && after) return before + '\n\n' + after;
  if (before) return before + '\n';
  if (after) return after + '\n';
  return '';
}

function backupIfNeeded(): void {
  if (fs.existsSync(SSH_CONFIG) && !fs.existsSync(SSH_BACKUP)) {
    fs.copyFileSync(SSH_CONFIG, SSH_BACKUP);
    fs.chmodSync(SSH_BACKUP, 0o600);
  }
}

export function writeSSHConfig(config: ShftConfig): { written: number } {
  const entries = buildSSHEntries(config);

  if (entries.length === 0) {
    return { written: 0 };
  }

  if (!fs.existsSync(SSH_DIR)) {
    fs.mkdirSync(SSH_DIR, { recursive: true, mode: 0o700 });
  }

  backupIfNeeded();

  const existing = fs.existsSync(SSH_CONFIG)
    ? fs.readFileSync(SSH_CONFIG, 'utf-8')
    : '';

  const cleaned = stripManagedBlock(existing);
  const block = renderSSHBlock(entries);
  const merged = cleaned
    ? cleaned.trimEnd() + '\n\n' + block + '\n'
    : block + '\n';

  fs.writeFileSync(SSH_CONFIG, merged, { mode: 0o600 });

  return { written: entries.length };
}

export { MARKER_START, MARKER_END, buildSSHEntries, renderSSHBlock, stripManagedBlock };

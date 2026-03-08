import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const HOME = os.homedir();

export interface CLIStatus {
  installed: boolean;
  authenticated: boolean;
  user?: string;
}

function commandExists(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function runQuiet(cmd: string, args: string[]): string | undefined {
  try {
    return execFileSync(cmd, args, { stdio: 'pipe', timeout: 10000 }).toString().trim();
  } catch {
    return undefined;
  }
}

// ── GitHub ──────────────────────────────────────────────────────────

export function checkGitHub(): CLIStatus {
  if (!commandExists('gh')) {
    return { installed: false, authenticated: false };
  }

  const status = runQuiet('gh', ['auth', 'status']);
  if (!status || status.includes('not logged')) {
    return { installed: true, authenticated: false };
  }

  // Extract username from gh auth status output
  const userMatch = status.match(/Logged in to github\.com account (\S+)/i)
    ?? status.match(/account:\s*(\S+)/i);
  return {
    installed: true,
    authenticated: true,
    user: userMatch?.[1],
  };
}

export async function addSSHKeyToGitHub(
  pubKeyPath: string,
  title: string,
): Promise<boolean> {
  if (!commandExists('gh')) return false;

  const check = checkGitHub();
  if (!check.authenticated) return false;

  if (!fs.existsSync(pubKeyPath)) return false;

  try {
    execFileSync('gh', ['ssh-key', 'add', pubKeyPath, '--title', title], {
      stdio: 'pipe',
      timeout: 15000,
    });
    return true;
  } catch {
    return false;
  }
}

// ── Vercel ──────────────────────────────────────────────────────────

export function checkVercel(): CLIStatus {
  if (!commandExists('vercel')) {
    return { installed: false, authenticated: false };
  }

  const whoami = runQuiet('vercel', ['whoami']);
  if (!whoami) {
    return { installed: true, authenticated: false };
  }

  return { installed: true, authenticated: true, user: whoami };
}

export function getVercelToken(): string | undefined {
  // Vercel CLI stores auth in ~/.config/com.vercel.cli/auth.json
  const authPaths = [
    path.join(HOME, '.config', 'com.vercel.cli', 'auth.json'),
    path.join(HOME, '.local', 'share', 'com.vercel.cli', 'auth.json'),
  ];

  for (const authPath of authPaths) {
    if (fs.existsSync(authPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(authPath, 'utf-8'));
        // auth.json has { token: "..." } at top level
        if (data.token) return data.token;
      } catch {
        // ignore parse errors
      }
    }
  }

  return undefined;
}

export function runVercelLogin(): boolean {
  if (!commandExists('vercel')) return false;

  try {
    execFileSync('vercel', ['login'], { stdio: 'inherit', timeout: 120000 });
    return true;
  } catch {
    return false;
  }
}

// ── Supabase ────────────────────────────────────────────────────────

export function checkSupabase(): CLIStatus {
  if (!commandExists('supabase')) {
    return { installed: false, authenticated: false };
  }

  // Supabase CLI reads from ~/.supabase/access-token or env var
  const tokenPath = path.join(HOME, '.supabase', 'access-token');
  const hasEnvToken = !!process.env.SUPABASE_ACCESS_TOKEN;
  const hasFileToken = fs.existsSync(tokenPath);

  if (!hasEnvToken && !hasFileToken) {
    return { installed: true, authenticated: false };
  }

  return { installed: true, authenticated: true };
}

export function getSupabaseToken(): string | undefined {
  // Check env first
  if (process.env.SUPABASE_ACCESS_TOKEN) {
    return process.env.SUPABASE_ACCESS_TOKEN;
  }

  // Then check file
  const tokenPath = path.join(HOME, '.supabase', 'access-token');
  if (fs.existsSync(tokenPath)) {
    try {
      return fs.readFileSync(tokenPath, 'utf-8').trim();
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export function runSupabaseLogin(): boolean {
  if (!commandExists('supabase')) return false;

  try {
    execFileSync('supabase', ['login'], { stdio: 'inherit', timeout: 120000 });
    return true;
  } catch {
    return false;
  }
}

// ── Summary ─────────────────────────────────────────────────────────

export interface AuthSummary {
  github: CLIStatus;
  vercel: CLIStatus;
  supabase: CLIStatus;
}

export function checkAllAuth(): AuthSummary {
  return {
    github: checkGitHub(),
    vercel: checkVercel(),
    supabase: checkSupabase(),
  };
}

import fs from 'node:fs';
import { expandTilde } from './config.js';
import type { ShftConfig } from '../types/index.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateConfig(config: ShftConfig): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (Object.keys(config.personas).length === 0) {
    errors.push('No personas defined in config.');
  }

  for (const [name, persona] of Object.entries(config.personas)) {
    if (persona.github?.ssh_key) {
      const keyPath = expandTilde(persona.github.ssh_key);
      if (!fs.existsSync(keyPath)) {
        warnings.push(`[${name}] SSH key not found: ${keyPath}`);
      }
    }

    if (persona.claude?.config_dir) {
      const dir = expandTilde(persona.claude.config_dir);
      if (!fs.existsSync(dir)) {
        warnings.push(`[${name}] Claude config dir not found: ${dir}`);
      }
    }

    if (persona.google_workspace?.service_account) {
      const saPath = expandTilde(persona.google_workspace.service_account);
      if (!fs.existsSync(saPath)) {
        warnings.push(`[${name}] Google service account not found: ${saPath}`);
      }
    }

    const hasTools = persona.claude || persona.github || persona.vercel
      || persona.supabase || persona.google_workspace || persona.git;
    if (!hasTools) {
      warnings.push(`[${name}] No tools configured — persona won't set any env vars.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

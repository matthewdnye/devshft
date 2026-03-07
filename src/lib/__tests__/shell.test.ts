import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildExports, buildUnsets, getManagedEnvVars } from '../shell.js';
import type { ResolvedPersona } from '../persona.js';

const mockResolved: ResolvedPersona = {
  name: 'matt',
  display: 'Matt Nye',
  type: 'human',
  env: {
    SHFT_ACTIVE_PERSONA: 'matt',
    CLAUDE_CONFIG_DIR: '/Users/matt/.claude-matt',
    GIT_AUTHOR_NAME: 'Matt Nye',
    GIT_AUTHOR_EMAIL: 'matt@example.com',
  },
};

describe('buildExports', () => {
  const originalShell = process.env.SHELL;

  afterEach(() => {
    if (originalShell) {
      process.env.SHELL = originalShell;
    } else {
      delete process.env.SHELL;
    }
  });

  it('generates bash/zsh export statements', () => {
    process.env.SHELL = '/bin/zsh';
    const output = buildExports(mockResolved);
    expect(output).toContain("export SHFT_ACTIVE_PERSONA='matt';");
    expect(output).toContain("export CLAUDE_CONFIG_DIR='/Users/matt/.claude-matt';");
    expect(output).toContain("export GIT_AUTHOR_NAME='Matt Nye';");
  });

  it('generates fish set statements', () => {
    process.env.SHELL = '/usr/bin/fish';
    const output = buildExports(mockResolved);
    expect(output).toContain("set -gx SHFT_ACTIVE_PERSONA 'matt';");
    expect(output).toContain("set -gx CLAUDE_CONFIG_DIR '/Users/matt/.claude-matt';");
  });

  it('escapes single quotes in values', () => {
    process.env.SHELL = '/bin/zsh';
    const resolved: ResolvedPersona = {
      name: 'test',
      display: "O'Brien",
      type: 'human',
      env: { SHFT_ACTIVE_PERSONA: "it's a test" },
    };
    const output = buildExports(resolved);
    expect(output).toContain("export SHFT_ACTIVE_PERSONA='it'\\''s a test';");
  });

  it('ends with newline', () => {
    const output = buildExports(mockResolved);
    expect(output.endsWith('\n')).toBe(true);
  });
});

describe('buildUnsets', () => {
  const originalShell = process.env.SHELL;

  afterEach(() => {
    if (originalShell) {
      process.env.SHELL = originalShell;
    } else {
      delete process.env.SHELL;
    }
  });

  it('generates unset statements for all managed vars', () => {
    process.env.SHELL = '/bin/zsh';
    const output = buildUnsets();
    expect(output).toContain('unset SHFT_ACTIVE_PERSONA;');
    expect(output).toContain('unset CLAUDE_CONFIG_DIR;');
    expect(output).toContain('unset VERCEL_TOKEN;');
  });

  it('generates fish set -e statements', () => {
    process.env.SHELL = '/usr/bin/fish';
    const output = buildUnsets();
    expect(output).toContain('set -e SHFT_ACTIVE_PERSONA;');
  });
});

describe('getManagedEnvVars', () => {
  it('returns all managed variable names', () => {
    const vars = getManagedEnvVars();
    expect(vars).toContain('SHFT_ACTIVE_PERSONA');
    expect(vars).toContain('CLAUDE_CONFIG_DIR');
    expect(vars).toContain('VERCEL_TOKEN');
    expect(vars).toContain('GIT_AUTHOR_NAME');
    expect(vars.length).toBeGreaterThan(5);
  });
});

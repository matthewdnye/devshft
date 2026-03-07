import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resolveTokenValue, resolvePathValue, resolvePersona } from '../persona.js';
import type { Persona } from '../../types/index.js';

describe('resolveTokenValue', () => {
  it('returns plain strings as-is', () => {
    expect(resolveTokenValue('hello')).toBe('hello');
    expect(resolveTokenValue('tok_abc123')).toBe('tok_abc123');
  });

  it('expands ${ENV_VAR} syntax', () => {
    process.env.TEST_SHFT_TOKEN = 'secret123';
    expect(resolveTokenValue('${TEST_SHFT_TOKEN}')).toBe('secret123');
    delete process.env.TEST_SHFT_TOKEN;
  });

  it('throws on unset env var', () => {
    delete process.env.NONEXISTENT_VAR;
    expect(() => resolveTokenValue('${NONEXISTENT_VAR}')).toThrow(
      'Environment variable "NONEXISTENT_VAR" is not set'
    );
  });

  it('throws on op:// references with future version message', () => {
    expect(() => resolveTokenValue('op://vault/item/field')).toThrow(
      '1Password op:// references are not yet supported'
    );
  });

  it('does not expand partial ${} patterns', () => {
    expect(resolveTokenValue('prefix_${VAR}_suffix')).toBe('prefix_${VAR}_suffix');
    expect(resolveTokenValue('$VAR')).toBe('$VAR');
  });
});

describe('resolvePathValue', () => {
  it('expands tilde in paths', () => {
    const result = resolvePathValue('~/.claude-matt');
    expect(result).not.toContain('~');
    expect(result).toMatch(/\.claude-matt$/);
  });

  it('expands env var then tilde', () => {
    process.env.TEST_SHFT_PATH = '~/.config/test';
    const result = resolvePathValue('${TEST_SHFT_PATH}');
    expect(result).not.toContain('~');
    expect(result).toMatch(/\.config\/test$/);
    delete process.env.TEST_SHFT_PATH;
  });
});

describe('resolvePersona', () => {
  const persona: Persona = {
    display: 'Test User',
    type: 'human',
    claude: { config_dir: '~/.claude-test' },
    github: { username: 'testuser', ssh_host: 'github-test', ssh_key: '~/.ssh/id_test' },
    git: { name: 'Test User', email: 'test@example.com' },
  };

  it('sets SHFT_ACTIVE_PERSONA', () => {
    const resolved = resolvePersona('test', persona);
    expect(resolved.env['SHFT_ACTIVE_PERSONA']).toBe('test');
  });

  it('resolves all configured tool env vars', () => {
    const resolved = resolvePersona('test', persona);
    expect(resolved.env['CLAUDE_CONFIG_DIR']).toMatch(/\.claude-test$/);
    expect(resolved.env['SHFT_GITHUB_USER']).toBe('testuser');
    expect(resolved.env['SHFT_GITHUB_SSH_HOST']).toBe('github-test');
    expect(resolved.env['GIT_AUTHOR_NAME']).toBe('Test User');
    expect(resolved.env['GIT_AUTHOR_EMAIL']).toBe('test@example.com');
    expect(resolved.env['GIT_COMMITTER_NAME']).toBe('Test User');
    expect(resolved.env['GIT_COMMITTER_EMAIL']).toBe('test@example.com');
  });

  it('omits env vars for unconfigured tools', () => {
    const minimal: Persona = { display: 'Minimal', type: 'entity' };
    const resolved = resolvePersona('min', minimal);
    expect(resolved.env['SHFT_ACTIVE_PERSONA']).toBe('min');
    expect(resolved.env['CLAUDE_CONFIG_DIR']).toBeUndefined();
    expect(resolved.env['VERCEL_TOKEN']).toBeUndefined();
  });
});

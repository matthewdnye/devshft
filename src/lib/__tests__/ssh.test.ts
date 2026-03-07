import { describe, it, expect } from 'vitest';
import { buildSSHEntries, renderSSHBlock, stripManagedBlock, MARKER_START, MARKER_END } from '../ssh.js';
import type { ShftConfig } from '../../types/index.js';

const testConfig: ShftConfig = {
  version: 1,
  personas: {
    matt: {
      display: 'Matt Nye',
      type: 'human',
      github: {
        username: 'matthewdnye',
        ssh_host: 'github-matt',
        ssh_key: '~/.ssh/id_matt',
      },
    },
    gwen: {
      display: 'Gwen Ives',
      type: 'ai-agent',
      github: {
        username: 'gwen-ives',
        ssh_host: 'github-gwen',
        ssh_key: '~/.ssh/id_gwen',
      },
    },
    noGithub: {
      display: 'No GitHub',
      type: 'entity',
    },
  },
};

describe('buildSSHEntries', () => {
  it('creates entries for personas with ssh_host and ssh_key', () => {
    const entries = buildSSHEntries(testConfig);
    expect(entries).toHaveLength(2);
    expect(entries[0].host).toBe('github-matt');
    expect(entries[1].host).toBe('github-gwen');
  });

  it('skips personas without github config', () => {
    const entries = buildSSHEntries(testConfig);
    const hosts = entries.map(e => e.host);
    expect(hosts).not.toContain('noGithub');
  });

  it('expands tilde in identity file paths', () => {
    const entries = buildSSHEntries(testConfig);
    expect(entries[0].identityFile).not.toContain('~');
    expect(entries[0].identityFile).toMatch(/\.ssh\/id_matt$/);
  });
});

describe('renderSSHBlock', () => {
  it('renders entries between markers', () => {
    const entries = buildSSHEntries(testConfig);
    const block = renderSSHBlock(entries);
    expect(block).toContain(MARKER_START);
    expect(block).toContain(MARKER_END);
    expect(block).toContain('Host github-matt');
    expect(block).toContain('Host github-gwen');
    expect(block).toContain('IdentitiesOnly yes');
  });

  it('returns empty string for no entries', () => {
    expect(renderSSHBlock([])).toBe('');
  });
});

describe('stripManagedBlock', () => {
  it('removes managed block and preserves surrounding content', () => {
    const content = [
      'Host personal',
      '  HostName github.com',
      '',
      MARKER_START,
      '',
      'Host github-matt',
      '  HostName github.com',
      '',
      MARKER_END,
      '',
      'Host work',
      '  HostName gitlab.com',
    ].join('\n');

    const result = stripManagedBlock(content);
    expect(result).toContain('Host personal');
    expect(result).toContain('Host work');
    expect(result).not.toContain('Host github-matt');
    expect(result).not.toContain(MARKER_START);
  });

  it('returns content unchanged if no markers present', () => {
    const content = 'Host personal\n  HostName github.com\n';
    expect(stripManagedBlock(content)).toBe(content);
  });

  it('handles content with only the managed block', () => {
    const content = `${MARKER_START}\nHost github-matt\n${MARKER_END}`;
    const result = stripManagedBlock(content);
    expect(result).toBe('');
  });
});

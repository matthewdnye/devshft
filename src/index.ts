#!/usr/bin/env node

import { Command } from 'commander';
import { checkForUpdates } from './lib/version-check.js';
import { getPackageInfo } from './lib/package-info.js';

const { version } = getPackageInfo();

checkForUpdates();

const program = new Command();

program
  .name('shft')
  .description('Developer identity orchestration — switch your complete identity per terminal session.')
  .version(version);

program
  .command('use <persona>')
  .description('Switch to a persona (sets env vars for current session)')
  .option('--export', 'Output shell export statements only (for eval)')
  .action(async (persona: string, options: { export?: boolean }) => {
    const { useCommand } = await import('./commands/use.js');
    await useCommand(persona, options);
  });

program
  .command('off')
  .description('Deactivate the current persona (unsets env vars)')
  .option('--export', 'Output shell unset statements only (for eval)')
  .action(async (options: { export?: boolean }) => {
    const { offCommand } = await import('./commands/off.js');
    await offCommand(options);
  });

program
  .command('whoami')
  .description('Show the active persona in this session')
  .option('--json', 'Output as JSON')
  .action(async (options: { json?: boolean }) => {
    const { whoamiCommand } = await import('./commands/whoami.js');
    await whoamiCommand(options);
  });

program
  .command('list')
  .description('List all configured personas')
  .option('--json', 'Output as JSON')
  .action(async (options: { json?: boolean }) => {
    const { listCommand } = await import('./commands/list.js');
    await listCommand(options);
  });

program
  .command('status')
  .description('Show current session state and env var values')
  .option('--json', 'Output as JSON')
  .action(async (options: { json?: boolean }) => {
    const { statusCommand } = await import('./commands/status.js');
    await statusCommand(options);
  });

program
  .command('init')
  .description('Interactive setup wizard')
  .action(async () => {
    const { initCommand } = await import('./commands/init.js');
    await initCommand();
  });

program
  .command('new <persona>')
  .description('Add a new persona to your config')
  .action(async (persona: string) => {
    const { newCommand } = await import('./commands/new.js');
    await newCommand(persona);
  });

program.parseAsync().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  process.stderr.write(`${msg}\n`);
  process.exit(1);
});

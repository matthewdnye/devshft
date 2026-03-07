import chalk from 'chalk';

export async function offCommand(
  options: { export?: boolean },
): Promise<void> {
  // TODO(matt): Full implementation in Phase 1 (#10)
  if (options.export) {
    process.stderr.write(chalk.yellow('shft off --export not yet implemented\n'));
  } else {
    console.log(chalk.yellow('shft off not yet implemented'));
  }
}

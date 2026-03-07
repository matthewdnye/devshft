import chalk from 'chalk';
import { loadConfig, getActivePersonaName, configExists } from '../lib/config.js';

export async function whoamiCommand(
  options: { json?: boolean },
): Promise<void> {
  const activeName = getActivePersonaName();

  if (!activeName) {
    if (options.json) {
      console.log(JSON.stringify(null));
    } else {
      console.log(chalk.dim('  No SHFT persona active in this session.'));
    }
    return;
  }

  if (options.json) {
    const result: Record<string, string | undefined> = { name: activeName };
    if (configExists()) {
      try {
        const config = loadConfig();
        const persona = config.personas[activeName];
        if (persona) {
          result.display = persona.display;
          result.type = persona.type;
        }
      } catch {
        // Config unreadable — still report the active name
      }
    }
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (configExists()) {
    try {
      const config = loadConfig();
      const persona = config.personas[activeName];
      if (persona) {
        const typeLabel = chalk.dim(`[${persona.type}]`);
        console.log(`  ${chalk.bold(persona.display)} ${typeLabel} ${chalk.dim(`(${activeName})`)}`);
        return;
      }
    } catch {
      // Fall through to just show the name
    }
  }

  console.log(`  ${chalk.bold(activeName)}`);
}

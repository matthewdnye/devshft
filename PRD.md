# SHFT CLI — Design Review & Implementation Plan

## Context

SHFT (renamed from SHIFT to avoid shadowing the bash `shift` builtin) is a CLI tool for developer identity orchestration. It switches a developer's complete identity across Claude Code, GitHub, Vercel, Supabase, and Google Workspace — per terminal session, with zero cross-session interference.

The repo is greenfield (only LICENSE + TASKS.md exist). This plan covers building Phase 0 through Phase 4 as specified in TASKS.md, with design corrections identified during review.

## Key Design Decisions (from review)

| Decision | Resolution |
|---|---|
| Binary name | `shft` (avoids bash builtin conflict). npm package: `shft-cli` |
| `conf` dependency | **Removed** — unused, conflicts with custom YAML loader |
| `op://` 1Password | **Deferred to Phase 6** — Phase 1 supports plain strings + `${ENV_VAR}` only |
| Config validation | **zod** — single source of truth for types + runtime validation |
| Testing | **vitest** — unit tests for SSH merging, token resolution, export generation |
| `shft off` command | **Added** — unsets all SHFT-managed env vars in current session |
| Config version field | **Added** — `version: 1` at top level for future migration path |
| `inquirer` | Use `@inquirer/prompts` (modern, lighter, better TS support) |

## Spec Corrections

1. **`~/.shift/.active` file** (task 0.6 `getActivePersona()`) — contradicts the env-var-only design. Remove file-based tracking; `whoami`/`list` read `$SHFT_ACTIVE_PERSONA` directly.
2. **stdout vs stderr** — `shft use matt --export` must send ONLY shell statements to stdout. Human-friendly output goes to stderr. Without `--export`, print the friendly table to stdout (no export statements).
3. **SSH config writes** — Only during `shft init`, `shft new`, and a future `shft ssh-sync`. NOT on every `shft use` (SSH config is global state, env vars are session state).
4. **Tilde expansion** — `~/.claude-matt` in YAML needs explicit expansion in Node.js. Handle in config loader.
5. **File permissions** — `~/.shft/config.yaml` created with `0600`. Preserve `0600` on `~/.ssh/config` after modification.
6. **SSH config backup** — Create `~/.ssh/config.pre-shft` before first modification.
7. **Shell wrapper** — Forward all args: `command shft use "${@:2}" --export` not just `$2`.

## Renamed Structure

All references change from `shift` to `shft`:
- Binary: `shft`
- npm package: `shft-cli`
- Config dir: `~/.shft/`
- Config file: `~/.shft/config.yaml`
- Shell init: `~/.shft/shell-init.sh`
- Env var: `$SHFT_ACTIVE_PERSONA`
- SSH comments: `# managed by shft`

## Implementation Order

### Phase 0 — Repo & Project Scaffold

**Files to create:**
- `.gitignore`
- `package.json` — name `shft-cli`, bin `{ "shft": "./dist/index.js" }`, deps: commander, js-yaml, chalk, @inquirer/prompts, ora, zod; devDeps: typescript, @types/node, @types/js-yaml, tsx, vitest
- `tsconfig.json` — target ES2022, module NodeNext, outDir ./dist, strict true
- `src/types/index.ts` — zod schemas for Persona, ShftConfig, ToolConfig; export inferred TS types
- `src/lib/config.ts` — loadConfig(), saveConfig(), getPersona(). No file-based active persona.
- `src/index.ts` — Commander root program, register subcommands, version from package.json, shebang line
- `templates/example-config.yaml`

**Verify:** `npm run build` succeeds, `npm link && shft --help` shows subcommands.

### Phase 1 — Core `shft use` Command

**Files to create:**
- `src/commands/use.ts` — accept persona name, load config, resolve persona, output exports or friendly table based on `--export` flag
- `src/lib/shell.ts` — `buildExports(persona)` for bash/zsh, `buildFishExports(persona)` for fish, detect shell from `$SHELL`
- `src/lib/persona.ts` — `resolveTokenValue(token)` supporting plain strings and `${ENV_VAR}`. Error on `op://` with "coming in future version" message.
- `src/lib/ssh.ts` — `generateSSHConfig(personas)` with `# managed by shft` markers, merge strategy, backup before first write
- `src/commands/off.ts` — output unset statements for all SHFT-managed env vars

**Critical: stdout/stderr separation in `--export` mode.**

**Tests:** `src/lib/__tests__/shell.test.ts`, `src/lib/__tests__/persona.test.ts`, `src/lib/__tests__/ssh.test.ts`

**Verify:** `eval "$(shft use matt --export)"` sets all env vars. `echo $SHFT_ACTIVE_PERSONA` returns `matt`. Second terminal unaffected. `shft off` clears them.

### Phase 2 — Status & Discovery Commands

**Files to create:**
- `src/commands/whoami.ts` — reads `$SHFT_ACTIVE_PERSONA`
- `src/commands/list.ts` — lists all personas, marks active one
- `src/commands/status.ts` — shows full session state, env var values, git config

**Verify:** `shft list`, `shft whoami`, `shft status` all work correctly.

### Phase 3 — Setup & Onboarding

**Files to create:**
- `src/commands/init.ts` — interactive wizard using @inquirer/prompts
- `src/commands/new.ts` — add persona to existing config
- `src/lib/validate.ts` — zod-based config validation, warn on missing tools, check SSH key existence
- `~/.shft/shell-init.sh` template (generated by init)

**Shell init content:**
```bash
shft() {
  if [ "$1" = "use" ] && [ -n "$2" ]; then
    eval "$(command shft use "${@:2}" --export)"
  elif [ "$1" = "off" ]; then
    eval "$(command shft off --export)"
  else
    command shft "$@"
  fi
}
```

**Verify:** `shft init` runs end-to-end. Config written correctly. Shell function works.

### Phase 4 — Polish & Ship

- `README.md` with install, quickstart, command reference, config reference
- `src/lib/version-check.ts` — async npm registry check, non-blocking
- Error handling audit — no raw stack traces, helpful next-action suggestions
- `--json` flag on list, status, whoami
- `scripts/postinstall.ts`
- Final build check: `npm run build`, `npm pack`, `npm link`, full manual test

**Verify:** `npm i -g shft-cli && shft init` works end-to-end.

## Verification Plan

1. `npm run build` — clean compile, shebang in dist/index.js
2. `npm link && shft --help` — all subcommands listed
3. `npx vitest` — all unit tests pass
4. `eval "$(shft use matt --export)"` — env vars set correctly
5. `shft whoami` — returns active persona
6. `shft off` then `shft whoami` — no active persona
7. Open second terminal — unaffected by first
8. `shft init` — wizard completes, config written with 0600 permissions
9. `shft list` — shows all personas with active marker
10. `shft status` — shows current env var state

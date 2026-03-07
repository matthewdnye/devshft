# CLAUDE.md — shft-cli Project Instructions

## Project Overview

**shft** is a CLI tool for developer identity orchestration. It switches a developer's complete identity across Claude Code, GitHub, Vercel, Supabase, and Google Workspace — per terminal session, with zero cross-session interference.

- **Binary:** `shft` (NOT `shift` — avoids bash builtin conflict)
- **npm package:** `shft-cli`
- **Config dir:** `~/.shft/`
- **Config file:** `~/.shft/config.yaml`
- **Env var:** `$SHFT_ACTIVE_PERSONA`

## Tech Stack

```
Runtime:      Node.js + TypeScript (ESM, strict mode)
CLI:          Commander.js
Config:       js-yaml + zod (validation & types)
Prompts:      @inquirer/prompts (NOT inquirer)
Output:       chalk, ora
Testing:      vitest
Build:        tsc (target ES2022, module NodeNext)
```

## Key Design Decisions

| Decision | Resolution |
|----------|-----------|
| `conf` dependency | **Removed** — not used |
| `op://` 1Password | **Deferred to Phase 6** — Phase 1 supports plain strings + `${ENV_VAR}` only |
| Config validation | **zod** — single source of truth for types + runtime validation |
| Active persona tracking | **Env var only** (`$SHFT_ACTIVE_PERSONA`) — NO file-based `.active` tracking |
| SSH config writes | Only during `shft init`, `shft new`, `shft ssh-sync` — NOT on every `shft use` |
| Shell wrapper | Forward ALL args: `"${@:2}"` not just `"$2"` |

## Critical Conventions

### stdout vs stderr (NON-NEGOTIABLE)
- `shft use matt --export`: ONLY shell export statements go to stdout. Human-friendly output goes to stderr.
- Without `--export`: friendly table to stdout (no export statements).
- This is critical because `eval "$(shft use matt --export)"` must not eval human text.

### File Permissions
- `~/.shft/config.yaml` created with `0600`
- `~/.ssh/config` preserve `0600` after modification
- `~/.ssh/config.pre-shft` backup before first SSH modification

### Tilde Expansion
- `~/.claude-matt` in YAML needs explicit expansion in Node.js
- Handle in config loader and persona resolution

### Naming
- All references use `shft` not `shift`
- SSH comments: `# managed by shft`
- Shell init: `~/.shft/shell-init.sh`

## File Structure

```
src/
├── index.ts              CLI entrypoint (shebang + Commander)
├── commands/
│   ├── use.ts            shft use [name] (--export flag)
│   ├── off.ts            shft off (unset all env vars)
│   ├── list.ts           shft list
│   ├── whoami.ts         shft whoami
│   ├── status.ts         shft status
│   ├── init.ts           shft init (interactive wizard)
│   └── new.ts            shft new [name]
├── lib/
│   ├── config.ts         YAML loader, saver, getPersona
│   ├── persona.ts        Token resolution (plain, ${ENV}, op:// future)
│   ├── shell.ts          Export statement generation (bash/zsh/fish)
│   ├── ssh.ts            SSH config generation with merge strategy
│   ├── validate.ts       Zod-based config validation
│   ├── version-check.ts  Async npm registry version check
│   └── __tests__/        Vitest test files
├── types/
│   └── index.ts          Zod schemas + inferred TS types
templates/
└── example-config.yaml
scripts/
└── postinstall.ts
```

## GitHub Issues

All work is tracked in GitHub Issues with milestones:
- Phase 0: Repo & Project Scaffold (#1-#7)
- Phase 1: Core shft use Command (#8-#13)
- Phase 2: Status & Discovery Commands (#14-#16)
- Phase 3: Setup & Onboarding (#17-#21)
- Phase 4: Polish & Ship (#22-#28)

## Authoritative Source

The **PRD.md** in this repo is the authoritative spec. It contains corrections over TASKS.md. When in doubt, PRD wins.

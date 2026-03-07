# SHFT — Developer Identity Orchestration
## Claude Code Task File

> **How to use this file:**
> Open a Claude Code session in the repo root and say:
> *"Read TASKS.md and start on the next unchecked task in Phase 0."*
> Claude Code will check off tasks as it completes them. Pick up where you left off across sessions.

---

## Project Context

SHFT is a CLI tool that switches a developer's complete identity across Claude Code, GitHub, Vercel, Supabase, and Google Workspace — simultaneously, per terminal session, with zero interference across concurrent sessions.

**Core mechanic:** `shft use [persona]` exports environment variables and configures SSH for the current shell session only.

**Tech stack:**
- Node.js + TypeScript (ESM)
- Commander.js for CLI argument parsing
- js-yaml for config parsing
- chalk for terminal color output
- inquirer for interactive wizards
- Published to npm as `shft-cli`

**Repo structure to build:**
```
shft/
├── TASKS.md              ← this file
├── package.json
├── tsconfig.json
├── README.md
├── src/
│   ├── index.ts          ← CLI entrypoint
│   ├── commands/
│   │   ├── use.ts        ← shft use [name]
│   │   ├── list.ts       ← shft list
│   │   ├── whoami.ts     ← shft whoami
│   │   ├── status.ts     ← shft status
│   │   ├── init.ts       ← shft init (wizard)
│   │   └── new.ts        ← shft new [name]
│   ├── lib/
│   │   ├── config.ts     ← config loader/writer
│   │   ├── persona.ts    ← persona resolution logic
│   │   ├── ssh.ts        ← SSH config generator
│   │   ├── shell.ts      ← shell script output helpers
│   │   └── validate.ts   ← config validation
│   └── types/
│       └── index.ts      ← shared TypeScript types
├── templates/
│   └── example-config.yaml
└── scripts/
    └── postinstall.ts
```

---

## Phase 0 — Repo & Project Scaffold
*Goal: Working npm package that can be installed and run. Ship this.*

- [ ] **0.1** Initialize repo — `git init`, create `.gitignore` (node_modules, dist, .env, *.js.map)
- [ ] **0.2** Create `package.json` with:
  - name: `shft-cli`
  - bin: `{ "shft": "./dist/index.js" }`
  - type: `module`
  - scripts: `build`, `dev`, `prepublishOnly`
  - dependencies: `commander`, `js-yaml`, `chalk`, `inquirer`, `ora`, `conf`
  - devDependencies: `typescript`, `@types/node`, `@types/js-yaml`, `@types/inquirer`, `tsx`
- [ ] **0.3** Create `tsconfig.json` — target ES2022, module NodeNext, outDir `./dist`, strict true
- [ ] **0.4** Create `src/index.ts` — Commander root program, register all subcommands, version from package.json
- [ ] **0.5** Create `src/types/index.ts` — define `Persona`, `ShiftConfig`, `ToolConfig` interfaces
- [ ] **0.6** Create `src/lib/config.ts`:
  - Config file location: `~/.shft/config.yaml`
  - `loadConfig()` — reads and parses YAML, throws helpful error if missing
  - `saveConfig(config)` — writes YAML back to disk
  - `getPersona(name)` — returns persona or throws with list of valid names
  - `getActivePersona()` — reads `~/.shft/.active` to get current session persona
- [ ] **0.7** Build succeeds: `npm run build` produces `dist/index.js` with shebang line
- [ ] **0.8** `shft --version` and `shft --help` work after `npm link`

**Acceptance:** `npm link && shft --help` shows all subcommands listed.

---

## Phase 1 — Core `shft use` Command
*Goal: The money command. Everything else is secondary to this working perfectly.*

- [ ] **1.1** Create `src/commands/use.ts`:
  - Accept persona name as argument
  - Load config, resolve persona
  - Output shell export statements for all configured tools
  - Print confirmation table showing what was set
  - Handle missing persona with helpful error + list of available names

- [ ] **1.2** Implement `src/lib/shell.ts`:
  - `buildExports(persona)` — generates bash/zsh export statements:
    ```
    export CLAUDE_CONFIG_DIR="~/.claude-matt"
    export VERCEL_TOKEN="tok_xxx"
    export SUPABASE_ACCESS_TOKEN="sbp_xxx"
    export GWS_CONFIG_DIR="~/.config/gws-matt"
    export GIT_AUTHOR_NAME="Matt Nye"
    export GIT_AUTHOR_EMAIL="matt@matthewdnye.com"
    export GIT_COMMITTER_NAME="Matt Nye"
    export GIT_COMMITTER_EMAIL="matt@matthewdnye.com"
    export SHFT_ACTIVE_PERSONA="matt"
    ```
  - `buildFishExports(persona)` — fish shell variant (`set -x` syntax)
  - Detect current shell from `$SHELL` env var

- [ ] **1.3** Implement shell integration approach:
  - `shft use matt` outputs a shell script to stdout
  - User adds `eval "$(shft use matt)"` pattern OR
  - Provide shell function in `~/.shft/shell-init.sh` that wraps the command
  - The shell function is what gets added to `.zshrc`/`.bashrc` during `shft init`

- [ ] **1.4** Implement `src/lib/ssh.ts`:
  - `generateSSHConfig(personas)` — writes/updates `~/.ssh/config` entries
  - Each persona with a github section gets a `Host github-[name]` entry
  - Reads existing SSH config and merges (doesn't overwrite unrelated entries)
  - Marks SHFT-managed entries with `# managed by shft` comments

- [ ] **1.5** Implement `src/lib/persona.ts`:
  - `resolveTokenValue(token)` — handles:
    - Plain string: return as-is
    - `${ENV_VAR}` syntax: expand from environment
    - `op://vault/item/field` syntax: call `op read` via child_process (1Password)
  - Throws descriptive error if token can't be resolved

- [ ] **1.6** `shft use` output formatting:
  ```
  ✦ Switching to: Matt Nye — Principal
  
  ✓ Claude Code  → ~/.claude-matt
  ✓ GitHub       → matthewdnye (SSH: github-matt)
  ✓ Vercel       → tok_matt_*** [last 4 shown]
  ✓ Supabase     → sbp_matt_*** [last 4 shown]
  ✓ Google WS    → ~/.config/gws-matt
  ✓ git identity → Matt Nye <matt@matthewdnye.com>
  
  ✦ Now operating as: Matt Nye — Principal
  
  Note: This terminal session only. Other sessions unaffected.
  ```

**Acceptance:** `eval "$(shft use matt)"` in a terminal sets all env vars correctly. `echo $SHFT_ACTIVE_PERSONA` returns `matt`. A second terminal is unaffected.

---

## Phase 2 — Status & Discovery Commands

- [ ] **2.1** Create `src/commands/whoami.ts`:
  - Fast command — reads `$SHFT_ACTIVE_PERSONA` env var
  - Output: `✦ Matt Nye — Principal (matt)` with color
  - If no persona active: `○ No SHFT persona active in this session`

- [ ] **2.2** Create `src/commands/list.ts`:
  - List all personas from config
  - Mark the active one (from `$SHFT_ACTIVE_PERSONA`) with `●`
  - Show type indicator: `[human]` `[ai-agent]` `[entity]`
  - Show configured tools as icons: `◆ Claude  ◆ GitHub  ◆ Vercel  ◆ Supabase  ◆ Google`
  - Example output:
    ```
    SHFT Personas
    
    ● matt     Matt Nye — Principal      [human]    ◆ ◆ ◆ ◆ ◆
      gwen     Gwen Ives — Virtual COO   [ai-agent] ◆ ◆ ◆ ◆ ◆
      q        Q Companies — Entity      [entity]   ◆ ◆ ◆ ◆ ◆
    
    Run: shft use [name]
    ```

- [ ] **2.3** Create `src/commands/status.ts`:
  - Show full current session state
  - Read actual env vars and show what's set
  - Warn if env vars are set to values that don't match any configured persona (manual override)
  - Show `git config user.name` and `user.email` current values

**Acceptance:** `shft list` shows all 3 test personas. `shft whoami` returns active persona name. `shft status` shows env var state.

---

## Phase 3 — Setup & Onboarding

- [ ] **3.1** Create `templates/example-config.yaml`:
  ```yaml
  # SHFT Configuration
  # Location: ~/.shft/config.yaml
  
  personas:
    matt:
      display: "Matt Nye — Principal"
      type: human  # human | ai-agent | entity
      color: "#FF4D00"
      claude:
        config_dir: "~/.claude-matt"
      github:
        username: "matthewdnye"
        ssh_host: "github-matt"
        ssh_key: "~/.ssh/id_matt"
      vercel:
        token: "${VERCEL_TOKEN_MATT}"
      supabase:
        token: "${SUPABASE_TOKEN_MATT}"
      google_workspace:
        config_dir: "~/.config/gws-matt"
      git:
        name: "Matt Nye"
        email: "matt@matthewdnye.com"
  
    gwen:
      display: "Gwen Ives — Virtual COO"
      type: ai-agent
      color: "#a78bfa"
      claude:
        config_dir: "~/.claude-gwen"
      github:
        username: "gwen-ives"
        ssh_host: "github-gwen"
        ssh_key: "~/.ssh/id_gwen"
      vercel:
        token: "${VERCEL_TOKEN_GWEN}"
      supabase:
        token: "${SUPABASE_TOKEN_GWEN}"
      google_workspace:
        service_account: "~/.config/gws-keys/gwen-sa.json"
      git:
        name: "Gwen Ives"
        email: "gwen.ives@nyecorp.com"
  ```

- [ ] **3.2** Create `src/commands/init.ts` — interactive setup wizard:
  - Check if `~/.shft/config.yaml` exists — if yes, ask to overwrite or add persona
  - Step 1: Welcome message + explanation
  - Step 2: Gather first persona details (name, display name, type)
  - Step 3: Per-tool setup — for each tool, ask if they use it, collect token/config
  - Step 4: Generate SSH config entries (ask permission first)
  - Step 5: Ask which shell they use, offer to add shell function to rc file
  - Step 6: Write config, show summary, print `shft use [name]` to test

- [ ] **3.3** Create `src/commands/new.ts` — add a persona to existing config:
  - Same guided flow as init Step 2-4
  - Appends to existing config, doesn't overwrite

- [ ] **3.4** Shell init integration:
  - `shft init` writes `~/.shft/shell-init.sh`:
    ```bash
    # SHFT shell integration
    # Source this in your .zshrc/.bashrc:
    # source ~/.shft/shell-init.sh
    
    shft() {
      if [ "$1" = "use" ] && [ -n "$2" ]; then
        eval "$(command shft use "$2" --export)"
      else
        command shft "$@"
      fi
    }
    ```
  - Offers to append `source ~/.shft/shell-init.sh` to detected rc file

- [ ] **3.5** Create `src/lib/validate.ts`:
  - `validateConfig(config)` — check required fields per persona
  - Warn on missing tools (not error — partial config is fine)
  - Check SSH key files exist if specified
  - Check Claude config dirs exist if specified

**Acceptance:** `shft init` runs end-to-end without errors. Config file is written correctly. Shell function works.

---

## Phase 4 — Polish & Ship

- [ ] **4.1** Write `README.md` — must include:
  - One-line description
  - Install command (npm/bun/brew)
  - 30-second quickstart
  - Full command reference table
  - Config file reference with all fields documented
  - SSH setup guide
  - "How it works" section (env vars, no proxying, MIT)
  - Links to landing page and GitHub issues

- [ ] **4.2** Add `src/lib/version-check.ts`:
  - On run, async check npm registry for newer version
  - If behind: `💡 New version available: x.x.x → npm i -g shft-cli`
  - Non-blocking — doesn't delay command execution

- [ ] **4.3** Error handling audit:
  - Every command catches errors and prints human-readable messages
  - No raw stack traces to end users
  - Always suggest the next action (e.g., "Run `shft init` to set up your first persona")

- [ ] **4.4** Add `--json` flag to `list`, `status`, `whoami` — machine-readable output for scripting

- [ ] **4.5** Write `scripts/postinstall.ts` — on npm install, print:
  ```
  ✦ SHFT installed.
  
  Next: shft init
  Docs: https://getshft.dev
  ```

- [ ] **4.6** Final build check:
  - `npm run build` clean
  - `npm pack` — inspect tarball contents
  - `npm link` and run full command suite manually
  - Verify `eval "$(shft use matt)"` works in fresh shell

- [ ] **4.7** Publish:
  - `npm publish --access public`
  - Verify `npx shft-cli --version` works
  - Test clean install on fresh terminal

**Acceptance:** `npm i -g shft-cli && shft init` works end-to-end for a new user. Package is live on npm.

---

## Phase 5 — Landing Page Deployment
*The HTML file is already built (shft-site.html). Just needs hosting.*

- [ ] **5.1** Create GitHub repo: `eliteadvisortools/shft` (public, MIT)
- [ ] **5.2** Push code + landing page HTML to repo
- [ ] **5.3** Deploy landing page to Netlify or Vercel (drag and drop the HTML file — done)
- [ ] **5.4** Point domain (getshft.dev or shftcli.dev) at deployment
- [ ] **5.5** Update all placeholder GitHub URLs in site HTML to real repo URL
- [ ] **5.6** Add repo link to npm package.json `homepage` and `repository` fields
- [ ] **5.7** Create GitHub repo topics: `cli`, `developer-tools`, `identity`, `multi-account`, `claude-code`, `ai-agent`

**Acceptance:** `https://getshft.dev` loads. npm package links to GitHub. GitHub README links to site.

---

## Phase 6 — Post-Ship (v1.1 Backlog)
*Do these after npm is live and you've gotten first installs.*

- [ ] **6.1** direnv integration — `shft direnv init` generates `.envrc` for current directory
- [ ] **6.2** `shft edit [name]` — interactive editor for existing persona
- [ ] **6.3** `shft export` / `shft import` — encrypted persona bundles for machine migration
- [ ] **6.4** macOS menubar app (Tauri) — shows active `$SHFT_ACTIVE_PERSONA` in menu bar
- [ ] **6.5** 1Password `op://` token resolution in `resolveTokenValue()`
- [ ] **6.6** Token expiry detection — warn when Vercel/Supabase tokens are near expiry
- [ ] **6.7** `shft audit` — timestamped log of which persona ran which commands
- [ ] **6.8** Homebrew tap — `brew install shft-cli/tap/shft`

---

## Notes for Claude Code

- Always use TypeScript strict mode
- ESM throughout — no CommonJS (`import` not `require`)
- Keep each command file under ~150 lines — extract to lib/ if growing
- The `shft use` eval pattern is the core UX — protect it above all else
- Test in zsh (primary) then bash — fish is nice-to-have
- Never write tokens to disk — always read from env vars or resolve at runtime
- If you're unsure about a tool integration, stub it with a TODO comment and keep moving
- Commit after each Phase completes with message: `feat: phase [N] complete — [summary]`

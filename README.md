# shft

Developer identity orchestration — switch your complete identity across Claude Code, GitHub, Vercel, Supabase, and Google Workspace per terminal session.

## Install

```bash
npm i -g devshft
```

## Quickstart

```bash
# Set up your first persona
shft init

# Switch identity (in any terminal)
shft use matt

# Check who you are
shft whoami

# See full session state
shft status

# Deactivate
shft off
```

## How It Works

`shft` is a turnkey identity provisioning system. When you run `shft init`, it:

1. **Creates an isolated Claude Code instance** — full directory at `~/.shft/instances/<name>/` with shared config symlinked and auth copied from your existing install
2. **Generates an SSH keypair** — `ed25519` key at `~/.ssh/id_<name>` and prints the public key for GitHub
3. **Creates Google Workspace config dirs** — if configured
4. **Writes SSH config entries** — `Host github-<name>` entries auto-added to `~/.ssh/config`
5. **Installs a shell wrapper** — so `shft use matt` sets env vars in your current session (bash, zsh, and fish supported)

When you run `shft use matt`, it exports env vars like `CLAUDE_CONFIG_DIR`, `VERCEL_TOKEN`, `GIT_AUTHOR_NAME`, etc. — scoped to the current terminal session only. Other terminals are unaffected.

No proxying, no daemons, no background processes. Just env vars and isolated config dirs.

## Commands

| Command | Description |
|---------|-------------|
| `shft init` | Interactive setup wizard |
| `shft use <name>` | Switch to a persona |
| `shft off` | Deactivate current persona |
| `shft whoami` | Show active persona |
| `shft list` | List all personas |
| `shft status` | Show session state and env vars |
| `shft new <name>` | Add a persona to existing config |

### Flags

- `shft use <name> --export` — Output only shell export statements (for scripting)
- `shft off --export` — Output only unset statements
- `shft whoami --json` — JSON output
- `shft list --json` — JSON output
- `shft status --json` — JSON output

## Config Reference

Config lives at `~/.shft/config.yaml`:

```yaml
version: 1

personas:
  matt:
    display: "Matt Nye — Principal"
    type: human                        # human | ai-agent | entity
    color: "#FF4D00"                   # optional
    claude:
      config_dir: "~/.claude-matt"
    github:
      username: "matthewdnye"
      ssh_host: "github-matt"          # optional SSH host alias
      ssh_key: "~/.ssh/id_matt"        # optional SSH key path
    vercel:
      token: "${VERCEL_TOKEN_MATT}"    # plain string or ${ENV_VAR}
    supabase:
      token: "${SUPABASE_TOKEN_MATT}"
    google_workspace:
      config_dir: "~/.config/gws-matt"
      # OR: service_account: "~/.config/gws-keys/matt-sa.json"
    git:
      name: "Matt Nye"
      email: "matt@matthewdnye.com"
```

All tool sections are optional — configure only what you use.

Token values support:
- Plain strings: `"tok_abc123"`
- Environment variables: `"${VERCEL_TOKEN_MATT}"`
- 1Password (coming soon): `"op://vault/item/field"`

## SSH Setup

SSH keys and config entries are auto-provisioned during `shft init` / `shft new`. The generated entries in `~/.ssh/config`:

```
# --- managed by shft (start) ---

Host github-matt
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_matt
  IdentitiesOnly yes

# --- managed by shft (end) ---
```

A backup is created at `~/.ssh/config.pre-shft` before the first modification.

## Environment Variables Set

| Variable | Source |
|----------|--------|
| `SHFT_ACTIVE_PERSONA` | Always set |
| `CLAUDE_CONFIG_DIR` | `claude.config_dir` |
| `SHFT_GITHUB_USER` | `github.username` |
| `SHFT_GITHUB_SSH_HOST` | `github.ssh_host` |
| `VERCEL_TOKEN` | `vercel.token` |
| `SUPABASE_ACCESS_TOKEN` | `supabase.token` |
| `GWS_CONFIG_DIR` | `google_workspace.config_dir` |
| `GWS_SERVICE_ACCOUNT` | `google_workspace.service_account` |
| `GIT_AUTHOR_NAME` | `git.name` |
| `GIT_AUTHOR_EMAIL` | `git.email` |
| `GIT_COMMITTER_NAME` | `git.name` |
| `GIT_COMMITTER_EMAIL` | `git.email` |

## License

MIT

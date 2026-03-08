#!/bin/bash
set -euo pipefail

# devshft installer
# Usage: curl -fsSL https://raw.githubusercontent.com/matthewdnye/devshft/main/install.sh | bash

VERSION="${SHFT_VERSION:-latest}"
REPO="matthewdnye/devshft"
INSTALL_DIR="${SHFT_INSTALL_DIR:-$HOME/.shft/bin}"
BINARY_NAME="shft"

info() { printf "\033[0;34m%s\033[0m\n" "$1"; }
success() { printf "\033[0;32m%s\033[0m\n" "$1"; }
error() { printf "\033[0;31m%s\033[0m\n" "$1" >&2; }

# Check node is available
if ! command -v node &>/dev/null; then
  error "Node.js >= 18 is required. Install from https://nodejs.org"
  exit 1
fi

NODE_MAJOR=$(node -e 'console.log(process.versions.node.split(".")[0])')
if [ "$NODE_MAJOR" -lt 18 ]; then
  error "Node.js >= 18 is required (found v$(node -v))"
  exit 1
fi

# Resolve version
if [ "$VERSION" = "latest" ]; then
  info "Fetching latest version..."
  VERSION=$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" | grep '"tag_name"' | sed -E 's/.*"v?([^"]+)".*/\1/')
  if [ -z "$VERSION" ]; then
    error "Could not determine latest version. Try setting SHFT_VERSION=0.1.0"
    exit 1
  fi
fi

info "Installing devshft v${VERSION}..."

# Download bundle
DOWNLOAD_URL="https://github.com/${REPO}/releases/download/v${VERSION}/shft-bundle.cjs"
TMPFILE=$(mktemp)
trap 'rm -f "$TMPFILE"' EXIT

if ! curl -fsSL -o "$TMPFILE" "$DOWNLOAD_URL"; then
  error "Download failed. Check version: v${VERSION}"
  exit 1
fi

# Install
mkdir -p "$INSTALL_DIR"

# Copy the actual bundle
cp "$TMPFILE" "${INSTALL_DIR}/shft-bundle.cjs"
chmod 644 "${INSTALL_DIR}/shft-bundle.cjs"

# Create wrapper that invokes node
cat > "${INSTALL_DIR}/${BINARY_NAME}" <<'WRAPPER'
#!/bin/bash
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
exec node "${SCRIPT_DIR}/shft-bundle.cjs" "$@"
WRAPPER
chmod 755 "${INSTALL_DIR}/${BINARY_NAME}"

# Check PATH
if [[ ":$PATH:" != *":${INSTALL_DIR}:"* ]]; then
  SHELL_NAME=$(basename "${SHELL:-bash}")
  case "$SHELL_NAME" in
    zsh)  RC_FILE="$HOME/.zshrc" ;;
    bash) RC_FILE="${HOME}/.bash_profile"
          [ ! -f "$RC_FILE" ] && RC_FILE="$HOME/.bashrc" ;;
    fish) RC_FILE="$HOME/.config/fish/config.fish" ;;
    *)    RC_FILE="" ;;
  esac

  case "$SHELL_NAME" in
    fish) PATH_LINE="fish_add_path \$HOME/.shft/bin" ;;
    *)    PATH_LINE="export PATH=\"\$HOME/.shft/bin:\$PATH\"" ;;
  esac

  if [ -n "$RC_FILE" ] && [ -f "$RC_FILE" ]; then
    if ! grep -q '.shft/bin' "$RC_FILE" 2>/dev/null; then
      echo "" >> "$RC_FILE"
      echo "# devshft" >> "$RC_FILE"
      echo "$PATH_LINE" >> "$RC_FILE"
      info "Added ~/.shft/bin to PATH in ${RC_FILE}"
    fi
  else
    echo ""
    info "Add this to your shell rc file:"
    echo "  $PATH_LINE"
  fi
fi

echo ""
success "devshft v${VERSION} installed to ${INSTALL_DIR}/${BINARY_NAME}"
echo ""
info "Next steps:"
echo "  1. Restart your shell (or: source ~/.zshrc)"
echo "  2. Run: shft init"
echo ""

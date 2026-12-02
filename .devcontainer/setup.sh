#!/usr/bin/env bash
# GitHub Codespaces setup. Installs tools only; never calls either AI API or publishes a website.
set -euo pipefail

printf '\n[Maison Mestier] Preparing Node dependencies (no model/API requests)...\n'
npm ci --ignore-scripts --no-audit --no-fund

printf '\n[Maison Mestier] Installing Claude Code from the official installer...\n'
if ! command -v claude >/dev/null 2>&1 && [ ! -x "$HOME/.local/bin/claude" ]; then
  curl -fsSL https://claude.ai/install.sh | bash
fi

printf '\n[Maison Mestier] Installing Codex CLI...\n'
if ! command -v codex >/dev/null 2>&1; then
  npm install -g @openai/codex@latest --no-audit --no-fund
fi

printf '\n[Maison Mestier] Setup complete.\n'
printf 'Tools are installed, but NO AI request has been sent.\n'
printf 'Recommended: log in to Claude Code with Claude Pro and Codex with ChatGPT; no API keys needed.\n'
printf 'Then open a NEW terminal and run: claude  (implementation), codex  (review).\n'
printf 'Avoid API keys if you want no pay-as-you-go charges. Plans have their own usage limits.\n'
printf 'Do not run AI agents automatically and do not push changes to main without review.\n'

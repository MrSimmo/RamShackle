# In this machine's non-interactive shells node, npm and npx are broken nvm functions. Source this first:
#   . tools/env.sh
unset -f node npm npx 2>/dev/null
export PATH="$HOME/.nvm/versions/node/v24.16.0/bin:$PATH"

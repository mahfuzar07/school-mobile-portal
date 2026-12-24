
#!/usr/bin/env bash

set -Eeuo pipefail

# Expo deployment script
# Usage: ./deploy.sh ota | build | both

MODE="${1:-ota}"
CHANNEL="production"
PROFILE="production"

echo "=================================="
echo "      EXPO DEPLOYMENT TOOL"
echo "=================================="

# Check project
if [[ ! -f "package.json" || ! -f "app.json" && ! -f "app.config.js" && ! -f "app.config.ts" ]]; then
  echo "Error: Expo project not found!"
  exit 1
fi

# Check EAS authentication
if ! npx eas-cli@latest whoami >/dev/null 2>&1; then
  echo "Please login to Expo first:"
  npx eas-cli@latest login
fi

case "$MODE" in

  ota)
    echo "Publishing OTA Update..."
    npx eas-cli@latest update \
      --channel "$CHANNEL" \
      --message "OTA Update $(date '+%Y-%m-%d %H:%M:%S')"
    ;;

  build)
    echo "Building Android APK..."
    npx eas-cli@latest build \
      --platform android \
      --profile "$PROFILE"
    ;;

  both)
    echo "Building Android APK..."
    npx eas-cli@latest build \
      --platform android \
      --profile "$PROFILE"

    echo "Publishing OTA Update..."
    npx eas-cli@latest update \
      --channel "$CHANNEL" \
      --message "Build + OTA $(date '+%Y-%m-%d %H:%M:%S')"
    ;;

  *)
    echo "Usage:"
    echo "./deploy.sh ota"
    echo "./deploy.sh build"
    echo "./deploy.sh both"
    exit 1
    ;;
esac

echo "=================================="
echo "Deployment completed successfully!"
echo "=================================="


#!/usr/bin/env bash

set -Eeuo pipefail

# Expo deployment script
# Usage: ./deploy.sh ota | build | both | release

MODE="${1:-ota}"
CHANNEL="production"
PROFILE="production"
GITHUB_REPOSITORY="${GITHUB_MOBILE_RELEASE_REPOSITORY:-mahfuzar07/school-mobile-portal}"
RELEASE_TAG="${2:-v1.0.0}"
APK_ASSET_NAME="${MOBILE_APK_ASSET_NAME:-projuktik-school.apk}"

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

  release)
    if [[ -z "${APK_PATH:-}" || ! -f "$APK_PATH" ]]; then
      echo "Set APK_PATH to the local APK file before running release."
      exit 1
    fi
    if ! command -v gh >/dev/null 2>&1; then
      echo "GitHub CLI (gh) is required."
      exit 1
    fi
    if ! gh auth status >/dev/null 2>&1; then
      echo "Run: gh auth login"
      exit 1
    fi
    echo "Publishing GitHub release $RELEASE_TAG..."
    gh release create "$RELEASE_TAG" \
      "${APK_PATH}#${APK_ASSET_NAME}" \
      --repo "$GITHUB_REPOSITORY" \
      --title "Projuktik School $RELEASE_TAG" \
      --notes "Android APK release $RELEASE_TAG"
    ;;

  *)
    echo "Usage:"
    echo "./deploy.sh ota"
    echo "./deploy.sh build"
    echo "./deploy.sh both"
    echo "./deploy.sh release v1.0.0"
    exit 1
    ;;
esac

echo "=================================="
echo "Deployment completed successfully!"
echo "=================================="

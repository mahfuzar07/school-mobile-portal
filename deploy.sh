#!/usr/bin/env bash

set -Eeuo pipefail

# ============================================================
# PROJUKTIK SCHOOL - EXPO DEPLOYMENT TOOL
#
# Commands (login runs automatically when needed):
#   ./deploy.sh login
#   ./deploy.sh check
#   ./deploy.sh ota
#   ./deploy.sh build
#   ./deploy.sh both             # build APK + OTA update
#   ./deploy.sh release v1.0.1   # upload existing APK
#   ./deploy.sh publish v1.0.1   # build APK + GitHub Release
#
# Environment overrides:
#   EAS_CHANNEL=production
#   EAS_PROFILE=production
#   EAS_ENVIRONMENT=production   # development | preview | production
#   EAS_CLI_VERSION=latest       # set an exact version to pin
#   OTA_MESSAGE="Fix login bug"
#   GITHUB_MOBILE_RELEASE_REPOSITORY=owner/repo
#   MOBILE_APK_ASSET_NAME=projuktik-school.apk
#   APK_PATH=./build-output/projuktik-school.apk
#   ASSUME_YES=1                 # skip confirmation (CI)
#   ALLOW_DIRTY=1                # deploy with uncommitted changes
#   SKIP_QUALITY=1               # skip typecheck and lint
#
# CI: set EXPO_TOKEN and GH_TOKEN, no login prompt is needed.
# ============================================================

# ---------------- CONFIGURATION ----------------

MODE="${1:-ota}"
RELEASE_TAG="${2:-}"

CHANNEL="${EAS_CHANNEL:-production}"
PROFILE="${EAS_PROFILE:-production}"
ENVIRONMENT="${EAS_ENVIRONMENT:-production}"

GITHUB_REPOSITORY="${GITHUB_MOBILE_RELEASE_REPOSITORY:-mahfuzar07/school-mobile-portal}"

APK_ASSET_NAME="${MOBILE_APK_ASSET_NAME:-projuktik-school.apk}"
# Not ./dist: "eas update" overwrites that folder.
APK_PATH="${APK_PATH:-./build-output/${APK_ASSET_NAME}}"

BUILD_MESSAGE="Projuktik School Android Build"
OTA_MESSAGE="${OTA_MESSAGE:-Projuktik School OTA Update}"

EAS=(npx --yes "eas-cli@${EAS_CLI_VERSION:-latest}")

TMP_DIR=""

# ---------------- HELPERS ----------------

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
error()   { echo -e "${RED}[ERROR]${NC} $1" >&2; }
die()     { error "$1"; exit 1; }

cleanup() {
    if [[ -n "$TMP_DIR" ]]; then
        rm -rf "$TMP_DIR"
    fi
}

on_error() {
    local exit_code=$?
    error "Deployment failed at line $1 (exit code: $exit_code)"
    exit "$exit_code"
}

trap 'on_error $LINENO' ERR
trap cleanup EXIT

show_header() {
    echo
    echo "================================================"
    echo "        PROJUKTIK SCHOOL DEPLOYMENT"
    echo "================================================"
    echo " Mode        : $MODE"
    echo " Profile     : $PROFILE"
    echo " Channel     : $CHANNEL"
    echo " Environment : $ENVIRONMENT"
    echo " Repository  : $GITHUB_REPOSITORY"
    echo "================================================"
    echo
}

show_help() {
    cat <<EOF

Usage: ./deploy.sh <command> [tag]

  login            Login to Expo
  check            Check project, config and login
  ota              Publish OTA update (default)
  build            Build Android APK
  both             Build APK and publish OTA update
  release TAG      Upload existing APK to GitHub Release
  publish TAG      Build APK and publish to GitHub Release

Login runs automatically when you are not logged in.

EOF
}

confirm() {
    [[ "${ASSUME_YES:-0}" == "1" ]] && return 0
    [[ -t 0 ]] || die "No terminal for confirmation. Set ASSUME_YES=1."

    local answer
    read -r -p "$1 [y/N]: " answer
    [[ "$answer" =~ ^[Yy]$ ]] || die "Cancelled."
}

# ---------------- AUTO LOGIN ----------------

expo_login() {
    info "Checking Expo authentication..."

    local user
    if user="$("${EAS[@]}" whoami 2>/dev/null)"; then
        success "Logged in to Expo: ${user%%$'\n'*}"
        return 0
    fi

    [[ -t 0 ]] || die "Not logged in to Expo. Set EXPO_TOKEN for CI."

    warning "Not logged in to Expo. Starting login..."
    "${EAS[@]}" login || die "Expo login failed."
    "${EAS[@]}" whoami >/dev/null 2>&1 || die "Expo login could not be verified."
    success "Expo login successful."
}

github_login() {
    info "Checking GitHub authentication..."

    command -v gh >/dev/null 2>&1 || die \
        "GitHub CLI not installed. See https://cli.github.com"

    if ! gh auth status >/dev/null 2>&1; then
        [[ -t 0 ]] || die "Not logged in to GitHub. Set GH_TOKEN for CI."
        warning "Not logged in to GitHub. Starting login..."
        gh auth login || die "GitHub login failed."
    fi

    gh repo view "$GITHUB_REPOSITORY" >/dev/null 2>&1 || die \
        "Cannot access repository: $GITHUB_REPOSITORY"

    success "GitHub verified."
}

# ---------------- CHECKS ----------------

check_project() {
    info "Checking Expo project..."

    command -v node >/dev/null 2>&1 || die "Node.js is required."
    command -v npm  >/dev/null 2>&1 || die "npm is required."

    [[ -f package.json ]] || die "package.json not found."
    [[ -f eas.json ]]     || die "eas.json not found."

    if [[ ! -f app.json && ! -f app.config.js && ! -f app.config.ts &&
          ! -f app.config.mjs && ! -f app.config.cjs ]]; then
        die "Expo app configuration not found."
    fi

    success "Expo project detected."
}

check_eas_config() {
    info "Checking EAS configuration..."

    node - "$PROFILE" <<'NODE' || die "EAS configuration validation failed."
const fs = require("fs");
const name = process.argv[2];
const builds = JSON.parse(fs.readFileSync("eas.json", "utf8")).build || {};

// Follow "extends" so inherited settings are seen.
function resolve(key, seen = new Set()) {
  const profile = builds[key];
  if (!profile || seen.has(key)) {
    console.error(`Build profile "${key}" is missing or circular.`);
    process.exit(1);
  }
  seen.add(key);
  const base = profile.extends ? resolve(profile.extends, seen) : {};
  return { ...base, ...profile, android: { ...base.android, ...profile.android } };
}

if (resolve(name).android.buildType !== "apk") {
  console.error(`Profile "${name}" needs android.buildType = "apk".`);
  process.exit(1);
}
NODE

    success "Profile '$PROFILE' builds an APK."
}

check_git() {
    [[ "${ALLOW_DIRTY:-0}" == "1" ]] && return 0

    if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
        warning "Not a git repository. Skipping git check."
        return 0
    fi

    local changes
    changes="$(git status --porcelain -- . ':(exclude)*.apk')"
    [[ -z "$changes" ]] || die \
        "Uncommitted changes found. Commit them or use ALLOW_DIRTY=1."

    success "Git working tree is clean."
}

check_quality() {
    [[ "${SKIP_QUALITY:-0}" == "1" ]] && return 0

    if [[ -f tsconfig.json ]]; then
        info "Running TypeScript check..."
        npx --no-install tsc --noEmit || die "TypeScript check failed."
    fi

    info "Running lint (if configured)..."
    npm run lint --if-present || die "Lint failed."
}

check_release_tag() {
    [[ -n "$RELEASE_TAG" ]] || die \
        "Release tag required. Example: ./deploy.sh $MODE v1.0.1"

    [[ "$RELEASE_TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9.-]+)?$ ]] || die \
        "Invalid release tag: $RELEASE_TAG (example: v1.0.1)"
}

check_app_version() {
    local version
    version="$(npx --no-install expo config --type public --json 2>/dev/null |
        node -e 'console.log(JSON.parse(require("fs").readFileSync(0)).version || "")' \
        2>/dev/null)" || version=""

    local tag_version="${RELEASE_TAG#v}"
    tag_version="${tag_version%%-*}"

    if [[ -z "$version" ]]; then
        warning "Could not read app version."
    elif [[ "$version" != "$tag_version" ]]; then
        warning "App version is $version but tag is $RELEASE_TAG."
        confirm "Continue anyway?"
    fi
}

check_apk() {
    info "Validating APK..."

    [[ -s "$APK_PATH" ]] || die "APK missing or empty: $APK_PATH"

    # An APK is a ZIP file, so it starts with "PK".
    [[ "$(head -c 2 "$APK_PATH")" == "PK" ]] || die "Not a valid APK: $APK_PATH"

    success "APK verified: $APK_PATH"
}

# ---------------- BUILD ----------------

build_apk() {
    command -v curl >/dev/null 2>&1 || die "curl is required."

    info "Starting Android APK build (this can take a while)..."
    mkdir -p "$(dirname "$APK_PATH")"

    local json url
    json="$("${EAS[@]}" build \
        --platform android \
        --profile "$PROFILE" \
        --message "$BUILD_MESSAGE" \
        --wait \
        --non-interactive \
        --json)"

    url="$(node -e '
        const [b] = JSON.parse(process.argv[1]);
        const u = b?.artifacts?.applicationArchiveUrl ?? b?.artifacts?.buildUrl;
        if (b?.status !== "FINISHED" || !u) process.exit(1);
        console.log(u);
    ' "$json")" || die "Build did not finish or APK URL not found."

    info "Downloading APK..."
    curl -fL --retry 3 -o "${APK_PATH}.part" "$url"
    mv "${APK_PATH}.part" "$APK_PATH"

    check_apk
}

# ---------------- OTA ----------------

publish_ota() {
    info "Publishing OTA update to channel '$CHANNEL'..."

    "${EAS[@]}" update \
        --channel "$CHANNEL" \
        --environment "$ENVIRONMENT" \
        --message "$OTA_MESSAGE"

    success "OTA update published."
}

# ---------------- GITHUB RELEASE ----------------

publish_release() {
    check_apk

    # gh takes the asset name from the file name, so copy and rename.
    TMP_DIR="$(mktemp -d)"
    local asset="$TMP_DIR/$APK_ASSET_NAME"
    cp "$APK_PATH" "$asset"

    if gh release view "$RELEASE_TAG" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then
        warning "Release $RELEASE_TAG already exists."
        confirm "Replace its APK?"
        gh release upload "$RELEASE_TAG" "$asset" \
            --repo "$GITHUB_REPOSITORY" --clobber
    else
        local flags=()
        [[ "$RELEASE_TAG" == *-* ]] && flags+=(--prerelease)

        gh release create "$RELEASE_TAG" "$asset" \
            --repo "$GITHUB_REPOSITORY" \
            --title "Projuktik School $RELEASE_TAG" \
            --notes "Android APK release for Projuktik School ($RELEASE_TAG)." \
            ${flags[@]+"${flags[@]}"}
    fi

    success "GitHub Release published."

    local base="https://github.com/${GITHUB_REPOSITORY}/releases"
    echo
    if [[ "$RELEASE_TAG" == *-* ]]; then
        echo " Download URL: $base/download/$RELEASE_TAG/$APK_ASSET_NAME"
    else
        echo " Download URL: $base/latest/download/$APK_ASSET_NAME"
    fi
}

# ---------------- MAIN ----------------

case "$MODE" in
    help|-h|--help)
        show_help
        exit 0
        ;;
    login|check|ota|build|both|release|publish)
        ;;
    *)
        error "Unknown command: $MODE"
        show_help
        exit 1
        ;;
esac

show_header

# Cheap checks first, so mistakes fail fast.
if [[ "$MODE" == "release" || "$MODE" == "publish" ]]; then
    check_release_tag
fi

if [[ "$MODE" != "login" ]]; then
    check_project
fi

# Auto login for every command.
expo_login

case "$MODE" in
    login)
        ;;

    check)
        check_eas_config
        ;;

    ota)
        check_git
        check_quality
        confirm "Send OTA update to '$CHANNEL' users?"
        publish_ota
        ;;

    build)
        check_eas_config
        check_quality
        build_apk
        ;;

    both)
        check_eas_config
        check_git
        check_quality
        confirm "Build APK and send OTA update to '$CHANNEL' users?"
        build_apk
        publish_ota
        ;;

    release)
        check_apk
        github_login
        confirm "Publish $APK_PATH as $RELEASE_TAG?"
        publish_release
        ;;

    publish)
        check_eas_config
        github_login
        check_git
        check_quality
        check_app_version
        confirm "Build and publish $RELEASE_TAG?"
        build_apk
        publish_release
        ;;
esac

echo
success "Deployment process completed!"
#!/usr/bin/env bash
# Tags the main commit and creates its GitHub release from CHANGELOG.md. The release workflow runs
# it; it can also run by hand. RELEASE_COMMIT picks a commit other than main's last.
set -euo pipefail
cd "$(dirname "$0")/.."

git fetch -q origin main
commit="$(git rev-parse "${RELEASE_COMMIT:-origin/main}")"
version="$(git show "${commit}:package.json" |
  node -p "JSON.parse(require('fs').readFileSync(0)).version")"

if [[ "${version}" == "0.0.0" ]]; then
  echo "No version to release."
  exit 0
fi

if gh release view "v${version}" > /dev/null 2>&1; then
  echo "v${version} already has a release."
  exit 0
fi

notes="$(git show "${commit}:CHANGELOG.md" |
  awk -v heading="## ${version}" '$0 == heading { found = 1; next } /^## / { found = 0 } found')"
prerelease=false
[[ "${version}" == *-* ]] && prerelease=true

gh release create "v${version}" --target "${commit}" --title "v${version}" \
  --notes "${notes}" --prerelease="${prerelease}"

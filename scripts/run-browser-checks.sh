#!/usr/bin/env bash
# Keep every existing browser gate. Retry only an identified screenshot-capture
# timeout (runner infrastructure), once, in a fresh browser/test process.
set -euo pipefail

: "${CHROME_BIN:?Set CHROME_BIN to the local-only Chromium wrapper}"
: "${BROWSER_DEPS:?Set BROWSER_DEPS to the pinned Playwright package.json}"

suites=(
  check-reimagined
  check-chronicle-navigation
  check-people-galaxy
  check-portraits
  check-age-locks
  check-foldable-navigation
  check-free-quick-actions
  check-local-world
  check-business-venues
  check-job-merit
  check-minigame-scenarios
  check-player-friction
  check-playthrough-polish
  check-quality-audit
  check-catalog-recovery
  check-living-timeline
  check-catalog-artwork
  check-equipment-artwork
  check-career-arcs
  check-music-shuffle
  check-galactic-atlas
  check-service-obligations
  check-unwritten-paths
  check-family-realism
  check-career-network
  check-career-ops-routing
  check-power-accountability
  check-landlord-accountability
)
# Optional suite names support targeted local reproduction, not release skips.
if (( $# > 0 )); then suites=("$@"); fi

logs="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/galactic-browser-logs"
mkdir -p "$logs"

for suite in "${suites[@]}"; do
  if [[ ! "$suite" =~ ^check-[a-z0-9-]+$ || ! -f "scripts/$suite.mjs" ]]; then
    echo "Invalid browser suite: $suite" >&2
    exit 2
  fi
  limit=4m
  [[ "$suite" == check-reimagined ]] && limit=16m # comprehensive multi-version UI playthrough; do not skip assertions
  node_args=()
  if [[ "$suite" == check-catalog-artwork ]]; then
    limit=10m # exhaustive model and shop artwork catalog at two viewports
    node_args=(--import tsx)
  fi
  log="$logs/$suite.log"
  echo "=== $suite ==="
  if timeout --kill-after=10s "$limit" node "${node_args[@]}" "scripts/$suite.mjs" 2>&1 | tee "$log"; then
    continue
  else
    status=$?
  fi
  # Don't retry assertion, locator, or gameplay failures. Only a reported
  # screenshot timeout can justify one new isolated attempt.
  if grep -Eq 'page\.screenshot: Timeout [0-9]+ms exceeded' "$log" &&
     ! grep -Eq 'AssertionError|locator\.(waitFor|click|tap): Timeout|page\.waitForFunction: Timeout' "$log"; then
    echo "::warning::$suite encountered a screenshot timeout; retrying once."
    timeout --kill-after=10s "$limit" node "${node_args[@]}" "scripts/$suite.mjs" 2>&1 | tee "$logs/$suite.retry.log"
  else
    echo "Browser suite $suite failed (exit $status)." >&2
    exit "$status"
  fi
done

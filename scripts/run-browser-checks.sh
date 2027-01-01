#!/usr/bin/env bash
# Keep every existing browser gate. Retry only an identified screenshot-capture
# timeout (runner infrastructure), once, in a fresh browser/test process.
set -euo pipefail

# Single checked manifest is shared by standalone and matrix runs. Listing needs
# no browser installed; shard parsing validates the complete partition first.
if [[ "${1:-}" == --list ]]; then
  [[ $# == 1 ]] || { echo 'Usage: --list' >&2; exit 2; }
  node scripts/browser-check-shards.mjs --all
  exit
fi
: "${CHROME_BIN:?Set CHROME_BIN to the local-only Chromium wrapper}"
: "${BROWSER_DEPS:?Set BROWSER_DEPS to the pinned Playwright package.json}"

shard=false
if (( $# == 0 )); then
  requested="$(node scripts/browser-check-shards.mjs --all)"
  mapfile -t suites <<< "$requested"
elif [[ "$1" == --shard ]]; then
  [[ $# == 2 ]] || { echo 'Usage: --shard NAME' >&2; exit 2; }
  requested="$(node scripts/browser-check-shards.mjs --shard "$2")"
  mapfile -t suites <<< "$requested"
  shard=true
else
  # Explicit suite names support targeted local reproduction, not release skips.
  suites=("$@")
fi

# Two independent local Chromium processes on CI; one on developer machines.
# The optional override is useful for slower CPUs. Never drop a suite to speed up CI.
workers="${GC_BROWSER_WORKERS:-}"
if [[ -z "$workers" ]]; then
  if [[ "$shard" == true ]]; then workers=1
  elif [[ "${CI:-}" == true || "${GITHUB_ACTIONS:-}" == true ]]; then workers=2
  else workers=1; fi
fi
if [[ ! "$workers" =~ ^[1-4]$ ]]; then
  echo "GC_BROWSER_WORKERS must be an integer between 1 and 4." >&2
  exit 2
fi
if [[ "$shard" == true && "$workers" != 1 ]]; then
  echo 'Matrix shards must use GC_BROWSER_WORKERS=1 to avoid nested oversubscription.' >&2
  exit 2
fi

declare -A seen=() used_ports=()
for suite in "${suites[@]}"; do
  if [[ ! "$suite" =~ ^check-[a-z0-9-]+$ || ! -f "scripts/$suite.mjs" ]]; then
    echo "Invalid browser suite: $suite" >&2; exit 2
  fi
  if [[ -v seen[$suite] ]]; then
    echo "Duplicate browser suite: $suite" >&2; exit 2
  fi
  seen[$suite]=1
  # Validate the actual static/default Vite port in each suite; a new duplicated
  # port must be corrected instead of intermittently colliding in CI.
  port="$(grep -Eo 'port:[[:space:]]*[0-9]+|process\.env\.PORT[[:space:]]*\|\|[[:space:]]*[0-9]+' "scripts/$suite.mjs" | head -n1 | grep -Eo '[0-9]+$')" || {
    echo "Unable to determine unique Vite port for $suite." >&2; exit 2;
  }
  if [[ -v used_ports[$port] ]]; then
    echo "Conflicting Vite port $port: ${used_ports[$port]} and $suite." >&2; exit 2
  fi
  used_ports[$port]="$suite"
done
# Do not allow an inherited developer PORT override to route parallel dynamic
# suites onto the same port. Targeted single-suite direct/local runs retain it.
if (( ${#suites[@]} > 1 )); then unset PORT; fi

# Unique per invocation, suite and attempt. Failed first-attempt screenshots
# remain available even when the narrow retry succeeds.
log_root="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/galactic-browser-logs"
mkdir -p "$log_root"
logs="$(mktemp -d "$log_root/run.XXXXXXXX")"
artifacts="ui-checks/${logs##*/}"
mkdir -p "$artifacts"
echo "Browser gates: ${#suites[@]} suites, $workers worker(s); logs: $logs; images: $artifacts"

run_suite() {
  local suite="$1" limit=4m status log started="$SECONDS"
  local -a node_args=()
  [[ "$suite" == check-reimagined ]] && limit=16m
  if [[ "$suite" == check-catalog-artwork || "$suite" == check-slot-transactions ]]; then
    limit=10m
    node_args=(--import tsx)
  fi
  log="$logs/$suite.log"
  echo "=== START $suite ==="
  if GC_BROWSER_ARTIFACT_DIR="$artifacts/$suite/attempt-1" timeout --kill-after=10s "$limit" node "${node_args[@]}" "scripts/$suite.mjs" >"$log" 2>&1; then
    status=0
  else
    status=$?
  fi
  if (( status != 0 )); then
    # Never retry assertion, locator or gameplay failures, only transient runner
    # and Chromium infrastructure failures (screenshot timeout, browser/protocol
    # crash, or suite timeout kill). Preserve both attempt logs and artifacts.
    if { (( status == 124 )) || grep -Eq 'page\.screenshot: Timeout [0-9]+ms exceeded|Target page, context or browser has been closed|Protocol error|Execution context was destroyed|browserType\.launch|ERR_CONNECTION_REFUSED' "$log"; } &&
       ! grep -Eq 'AssertionError|locator\.(waitFor|click|tap): Timeout|page\.waitForFunction: Timeout' "$log"; then
      echo "::warning::$suite encountered a transient browser/runner failure (exit $status); retrying once."
      if GC_BROWSER_ARTIFACT_DIR="$artifacts/$suite/attempt-2" timeout --kill-after=10s "$limit" node "${node_args[@]}" "scripts/$suite.mjs" >"$logs/$suite.retry.log" 2>&1; then
        status=0
      else
        status=$?
      fi
    fi
  fi
  # Each suite writes only its own files. A successful result never erases a
  # failing run, including when the screenshot-only retry eventually passes.
  printf '%s\t%s\t%s\n' "$suite" "$status" "$((SECONDS-started))" > "$logs/$suite.result.tsv"
  echo "=== FINISH $suite (exit $status, $((SECONDS-started))s) ==="
  return "$status"
}

# Longest known gates first for the parallel run; remaining queue in original
# order. Deterministic priority and work-conserving scheduling (no idle lane
# while a runnable suite remains). Serial/local order remains unchanged.
if (( workers > 1 )); then
  queue=()
  for heavy in check-reimagined check-catalog-artwork check-equipment-artwork; do
    if [[ -v seen[$heavy] ]]; then queue+=("$heavy"); fi
  done
  for suite in "${suites[@]}"; do
    case "$suite" in check-reimagined|check-catalog-artwork|check-equipment-artwork) ;; *) queue+=("$suite") ;; esac
  done
else
  queue=("${suites[@]}")
fi

# bash 5.1+ wait -n -p (available on pinned Ubuntu 24.04). Track and reap every
# child, even after failure. Avoid an early exit that silently drops later gates.
declare -A running=()
next=0
failed=0
while (( next < ${#queue[@]} || ${#running[@]} > 0 )); do
  while (( next < ${#queue[@]} && ${#running[@]} < workers )); do
    suite="${queue[next]}"
    run_suite "$suite" &
    running[$!]="$suite"
    next=$((next+1))
  done
  finished=''
  if wait -n -p finished "${!running[@]}"; then result=0; else result=$?; fi
  if [[ -z "${finished:-}" ]]; then
    # Bash can discard a very fast child's status before wait -n observes it;
    # explicitly wait/reap one tracked PID (e.g. immediate fixture failure).
    for finished in "${!running[@]}"; do break; done
    if wait "$finished"; then result=0; else result=$?; fi
  fi
  if (( result != 0 )); then failed=1; fi
  unset 'running[$finished]'
done

# Replay logs only after all suites finish, in original order, so parallel
# processes cannot interleave tracebacks or GitHub annotations.
echo "=== Browser gate summary ==="
for suite in "${suites[@]}"; do
  if [[ ! -s "$logs/$suite.result.tsv" ]]; then
    echo "MISSING RESULT $suite" >&2; failed=1
  else
    cat "$logs/$suite.result.tsv"
    IFS=$'\t' read -r _ status _ < "$logs/$suite.result.tsv"
    if (( status != 0 )); then failed=1; fi
  fi
  if [[ -f "$logs/$suite.log" ]]; then cat "$logs/$suite.log"; fi
  if [[ -f "$logs/$suite.retry.log" ]]; then
    echo "=== $suite screenshot retry ==="
    cat "$logs/$suite.retry.log"
  fi
done
echo "All ${#suites[@]} browser gates attempted. Logs: $logs"
exit "$failed"

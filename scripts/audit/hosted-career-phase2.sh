#!/usr/bin/env bash
# Audit-only hosted runner. No OTA, main, artifact or cache operations.
set -euo pipefail
cd "$GITHUB_WORKSPACE"
test "$GITHUB_REPOSITORY" = mapleisedlinx-coder/Galactic-chronicle
branch=refs/heads/audit/job-career-phase2
test "$GITHUB_REF" = "$branch"
expected="$GITHUB_SHA"
test "$(git rev-parse HEAD)" = "$expected"
test "$(git ls-remote origin "$branch" | cut -f1)" = "$expected"
test "$(node -v)" = v24.24.0
test "$(env -u GH_TOKEN npx --yes bun@1.5.0 --version)" = 1.5.0
env -u GH_TOKEN npx --yes bun@1.5.0 install --frozen-lockfile
test -z "$(git status --porcelain)"
runtime=9850ac19ecae654730c1f0e57d80f39da73759b9
phase2base=e70d83fbaacdb84a020ff7659a61fa10b1fb7576
test "$(git rev-parse "$runtime^{tree}")" = 488749ad8e4fa1549edbab8a07c9a216be18bce5
git diff --exit-code "$runtime" -- src public package.json package-lock.json bun.lock
test -z "$(git ls-files --others --exclude-standard -- src public)"
protocol=(run-job-career-phase2.mjs job-career-worker.mjs job-career-result-validation.mjs job-career-batches.mjs job-career-context.mjs job-career-lease.mjs job-career-founder-gate.mjs job-career-phase1-context.mjs job-career-capacity.mjs)
for file in "${protocol[@]}"; do
  git diff --exit-code "$phase2base" -- "scripts/audit/$file"
done
git diff --exit-code "$phase2base" -- docs/audit/job-career-phase2-manifest.jsonl.gz
test "$(gzip -dc docs/audit/job-career-phase2-manifest.jsonl.gz | sha256sum | cut -d' ' -f1)" = 73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885

dir=audit/job-career-phase2
helper=scripts/audit/hosted-career-phase2.mjs
founder_sha="$(node "$helper" trigger audit/job-career-phase2-trigger.json)"
founder_branch=refs/heads/audit/bulk-111
test "$(git ls-remote origin "$founder_branch" | cut -f1)" = "$founder_sha"
git fetch --no-tags origin "$founder_branch"
test "$(git rev-parse FETCH_HEAD)" = "$founder_sha"
founders="$RUNNER_TEMP/frozen-founders"
git worktree add --detach "$founders" "$founder_sha"
test "$(git -C "$founders" rev-parse HEAD)" = "$founder_sha"
test ! -e "$founders/audit/bulk-111/coordinator.lock"
ln -s "$GITHUB_WORKSPACE/node_modules" "$founders/node_modules"
(
  cd "$founders"
  env -u GH_TOKEN node --import tsx scripts/audit-bulk-lifetimes.mjs --status
) > "$RUNNER_TEMP/founder-status.log"
tail -n +2 "$RUNNER_TEMP/founder-status.log" > "$RUNNER_TEMP/founder-status.json"
node "$helper" founders "$RUNNER_TEMP/founder-status.json"
phase1="$founders/audit/bulk-111"
controller=scripts/audit/run-job-career-phase2.mjs
base=("--phase1-dir=$phase1" "--directory=$dir" "--batch-size=16")
status="$RUNNER_TEMP/career-status.json"
proof="$dir/hosted-preflight.json"
runstatus() {
  test ! -e "$dir/coordinator.lock"
  test "$(git ls-remote origin "$founder_branch" | cut -f1)" = "$founder_sha"
  env -u GH_TOKEN node --import tsx "$controller" "${base[@]}" --status > "$status"
}
# This calls the controller's independent full phase1 gate BEFORE any smoke.
runstatus

# Run exact known noncounting index twice in separate fresh scratch processes.
# The controller restricts smoke directories to /tmp.
scratch="$(mktemp -d /tmp/gc-career-smoke.XXXXXX)"
for run in first second; do
  env -u GH_TOKEN node --import tsx "$controller" --smoke=1642 --workers=1 --batch-size=1 --directory="$scratch/$run"
  env -u GH_TOKEN node --import tsx "$controller" --smoke=1642 --workers=1 --batch-size=1 --directory="$scratch/$run" --status > "$scratch/$run.status.json"
done
mkdir -p "$dir/provenance"
repeat="$dir/provenance/hosted-smoke-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT.json"
node "$helper" preflight "$status" "$RUNNER_TEMP/founder-status.json" "$founder_sha" "$scratch/first" "$scratch/first.status.json" "$scratch/second" "$scratch/second.status.json" "$proof" "$repeat"

# Normal fast-forward only, with explicit current remote head check. GH_TOKEN
# is the short-lived, repository-scoped Actions token, never a user token.
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
commit_push() {
  test "$(git rev-parse HEAD)" = "$expected"
  test "$(git ls-remote origin "$branch" | cut -f1)" = "$expected"
  git commit -m "$1"
  git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin HEAD:"$branch"
  expected="$(git rev-parse HEAD)"
  test "$(git ls-remote origin "$branch" | cut -f1)" = "$expected"
}
git add -- "$proof" "$repeat"
node "$helper" staged preflight "$repeat"
commit_push 'Audit: verify hosted career preflight and noncounting smoke'

# A first official 15-batch pilot freezes all 797 ordered batches and measures
# 240 catalog rows; subsequent epochs use unchanged 16-row batch contexts.
# Leave 60 minutes before the job timeout to avoid starting a long final epoch.
deadline=$(( $(date +%s) + 16200 ))
while (( $(date +%s) < deadline )); do
  runstatus
  node "$helper" status "$status" "$proof"
  before="$(node -p "require('$status').officialProcessed")"
  if (( before == 12652 )); then break; fi
  test "$(git ls-remote origin "$branch" | cut -f1)" = "$expected"
  limit=16
  if (( before == 0 )); then limit=15; else test "$before" -ge 240; fi
  started="$(date +%s)"
  env -u GH_TOKEN node --import tsx "$controller" "${base[@]}" --workers=2 --limit-batches="$limit"
  runstatus
  node "$helper" status "$status" "$proof"
  after="$(node -p "require('$status').officialProcessed")"
  test "$after" -gt "$before"
  if (( before == 0 )); then test "$after" = 240; fi
  cp "$status" "$dir/checkpoint.json"
  git add -A -- "$dir/checkpoint.json" "$dir/execution.json" "$dir/ordered-batch-plan.json" "$dir/batches"
  node "$helper" staged epoch
  commit_push "Audit: exact closed career checkpoint $after/12652"
  echo "Closed epoch: $((after-before)) manifest rows in $(( $(date +%s)-started )) seconds incl validation and commit"
done
runstatus
node "$helper" status "$status" "$proof"
if [[ "$(node -p "require('$status').officialProcessed")" != 12652 ]]; then
  echo "Bounded hosted run stopped between naturally completed ordered epochs; explicit trigger-file continuation required."
fi

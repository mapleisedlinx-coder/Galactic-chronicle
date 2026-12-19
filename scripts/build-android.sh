#!/usr/bin/env bash
# Run in the generated Capacitor Android project on the Ubuntu runner.
set -euo pipefail

chmod +x ./gradlew
args=(--init-script ../scripts/android-repositories.gradle :app:assembleDebug --no-daemon --console=plain --info --stacktrace --max-workers=2)
for attempt in 1 2; do
  echo "Android build attempt $attempt of 2 (four-minute limit)"
  if timeout --kill-after=15s 4m ./gradlew "${args[@]}"; then
    exit 0
  else
    status=$?
  fi

  case "$status" in
    124|137)
      echo "::warning::Gradle exceeded its build deadline or was killed (exit $status)."
      ;;
    130|143)
      exit "$status" # Respect cancellation.
      ;;
  esac
  if (( attempt == 2 )); then
    echo "::error::Android build failed twice. Check the Gradle output above (exit $status)."
    exit "$status"
  fi
  # Reuse completed downloads. Refreshing the whole dependency graph after
  # a failed request can make a repository outage substantially worse.
  echo "::warning::Retrying Gradle after exit $status in 5 seconds."
  sleep 5
done

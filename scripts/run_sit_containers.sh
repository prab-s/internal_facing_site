#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export SIT_ENV_FILE="${ENV_FILE:-.env.sit}"
if [[ ! -f "$SIT_ENV_FILE" ]]; then
  echo "SIT configuration is missing: $SIT_ENV_FILE" >&2
  exit 1
fi
# Only command-line image overrides select candidates; saved .env values must
# not silently pin subsequent launches to an old image.
requested_app_image="${SIT_APP_IMAGE:-}"
requested_public_image="${SIT_PUBLIC_IMAGE:-}"
requested_image_mode="${SIT_IMAGE_MODE:-source}"
set -a
source "$SIT_ENV_FILE"
set +a
export SIT_APP_IMAGE="$requested_app_image"
export SIT_PUBLIC_IMAGE="$requested_public_image"
export SIT_IMAGE_MODE="$requested_image_mode"
# Container localhost refers to the container, so translate the host DB address.
# Refuse to launch SIT against the production database name.
export SIT_CONTAINER_DATABASE_URL
SIT_CONTAINER_DATABASE_URL="$(python3 - <<'PY'
import os
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
u=urlsplit(os.environ.get('DATABASE_URL',''))
if not u.scheme.startswith('postgresql') or not u.path.strip('/'):
    raise SystemExit('SIT requires a PostgreSQL DATABASE_URL.')
prod=Path('.env.deploy')
if prod.exists():
    for line in prod.read_text().splitlines():
        if line.startswith('DATABASE_URL='):
            p=urlsplit(line.partition('=')[2].strip().strip('\"\''))
            if u.path == p.path:
                raise SystemExit('SIT and production database names must differ.')
if u.hostname in ('localhost','127.0.0.1','::1'):
    auth=u.netloc.rsplit('@',1)[0]+'@' if '@' in u.netloc else ''
    u=u._replace(netloc=auth+'host.containers.internal'+(':'+str(u.port) if u.port else ''))
print(urlunsplit(u))
PY
)"
# Validate configuration before building or replacing any containers.
resolve_image() {
  local reference="$1" resolved
  resolved="$(podman image inspect "$reference" --format '{{.Id}}')" || return
  if [[ -z "$resolved" ]]; then
    echo "Could not resolve SIT image: $reference" >&2
    return 1
  fi
  printf '%s\n' "$resolved"
}
if [[ -n "$SIT_APP_IMAGE" || -n "$SIT_PUBLIC_IMAGE" ]]; then
  if [[ -z "$SIT_APP_IMAGE" || -z "$SIT_PUBLIC_IMAGE" ]]; then
    echo 'Set both SIT_APP_IMAGE and SIT_PUBLIC_IMAGE to test candidate images.' >&2
    exit 1
  fi
  echo 'SIT image mode: explicit candidate images'
elif [[ "$SIT_IMAGE_MODE" == source ]]; then
  echo 'SIT image mode: current source, built with production Containerfiles'
  # BuildKit/Podman cache reuses unchanged layers while COPY detects changed source.
  # Both builds must succeed before compose touches the running SIT services.
  podman build -t localhost/fan-graphs:sit-current -f Containerfile .
  podman build -t localhost/vent-tech-catalogue:sit-current -f customer_facing/Containerfile .
  SIT_APP_IMAGE=localhost/fan-graphs:sit-current
  SIT_PUBLIC_IMAGE=localhost/vent-tech-catalogue:sit-current
elif [[ "$SIT_IMAGE_MODE" == production ]]; then
  echo 'SIT image mode: currently deployed production containers'
  SIT_APP_IMAGE="$(podman inspect fan-graphs-app --format '{{.Image}}')"
  SIT_PUBLIC_IMAGE="$(podman inspect vent-tech-catalogue --format '{{.Image}}')"
else
  echo "Unknown SIT_IMAGE_MODE: $SIT_IMAGE_MODE (use source or production)" >&2
  exit 1
fi
SIT_APP_IMAGE="$(resolve_image "$SIT_APP_IMAGE")"
SIT_PUBLIC_IMAGE="$(resolve_image "$SIT_PUBLIC_IMAGE")"
export SIT_APP_IMAGE SIT_PUBLIC_IMAGE
printf 'SIT internal image ID: %s\nSIT public image ID: %s\n' "$SIT_APP_IMAGE" "$SIT_PUBLIC_IMAGE"
echo 'Internal site: http://127.0.0.1:8001 — API: http://127.0.0.1:8002 — Public: http://127.0.0.1:8005'
compose=(podman compose --env-file "$SIT_ENV_FILE" -p fan-graphs-sit -f sit-compose.yml)
verify_sit_images() {
  local actual_app actual_public
  actual_app="$(podman inspect fan-graphs-sit-app --format '{{.Image}}')" || return
  actual_public="$(podman inspect vent-tech-catalogue-sit --format '{{.Image}}')" || return
  if [[ "$actual_app" != "$SIT_APP_IMAGE" || "$actual_public" != "$SIT_PUBLIC_IMAGE" ]]; then
    echo 'SIT image verification failed: running containers do not match the selected image IDs.' >&2
    return 1
  fi
  echo 'Verified: both SIT containers use the selected image IDs.'
}
for arg in "$@"; do
  if [[ "$arg" == "-d" || "$arg" == "--detach" ]]; then
    "${compose[@]}" up --remove-orphans "$@"
    verify_sit_images
    exit 0
  fi
done

# podman-compose's attached up uses `podman start -a` even for running
# containers, which can fail in crun with a missing exec.fifo. Start
# idempotently in detached mode, then follow logs without starting again.
"${compose[@]}" up --remove-orphans --detach "$@"
verify_sit_images
logs_pid=""
stop_sit() {
  local status=$?
  trap - EXIT INT TERM
  if [[ -n "$logs_pid" ]]; then
    kill -TERM -- "-$logs_pid" 2>/dev/null || true
    wait "$logs_pid" 2>/dev/null || true
  fi
  echo 'Stopping SIT services...'
  if ! "${compose[@]}" stop; then
    echo 'Could not stop all SIT services; check podman ps.' >&2
    if (( status == 0 )); then status=1; fi
  fi
  exit "$status"
}
trap stop_sit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
echo 'SIT is running. Following logs; press Ctrl+C to stop SIT.'
# Keep Ctrl+C in the launcher; terminate the log follower cleanly in cleanup.
setsid "${compose[@]}" logs --follow --tail=50 &
logs_pid=$!
wait "$logs_pid"

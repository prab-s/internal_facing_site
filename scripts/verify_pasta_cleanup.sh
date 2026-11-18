#!/usr/bin/env bash
# Run as the ordinary rootless Podman user after the AppArmor repair.
set -euo pipefail
if (( EUID == 0 )); then
  echo 'Run this check without sudo, as the rootless Podman user.' >&2
  exit 1
fi
container_name="pasta-cleanup-check-$(id -u)-$$"
cleanup() {
  if podman container exists "$container_name"; then
    podman rm -f "$container_name" >&2 || true
  fi
}
trap cleanup EXIT
# Use the existing app image, bypass its application entrypoint, and give this
# test its own pasta network. No production network or container is removed.
podman run --pull=never --detach --name "$container_name" --network pasta \
  --entrypoint /bin/sh localhost/fan-graphs:latest -c 'sleep 300' >/dev/null
if ! podman rm -f "$container_name"; then
  echo 'FAIL: Podman reported a cleanup error. Keep the output for diagnosis.' >&2
  exit 1
fi
if podman container exists "$container_name"; then
  echo 'FAIL: Disposable container still exists.' >&2
  exit 1
else
  exists_status=$?
  if (( exists_status != 1 )); then
    echo 'FAIL: Could not verify container removal.' >&2
    exit 1
  fi
fi
trap - EXIT
echo 'PASS: Disposable pasta container removed with no cleanup error.'

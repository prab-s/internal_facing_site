#!/usr/bin/env bash
# Shared by deployment and service startup. Resolve tags once, then give compose
# immutable IDs so a tag change cannot select a different image mid-startup.
resolve_production_images() {
  local app_ref="${APP_IMAGE:-localhost/fan-graphs:latest}"
  local public_ref="${PUBLIC_APP_IMAGE:-localhost/vent-tech-catalogue:latest}"
  APP_IMAGE="$(${PODMAN_BIN:-podman} image inspect "$app_ref" --format '{{.Id}}')" || return
  [[ -n "$APP_IMAGE" ]] || { echo "Cannot resolve application image: $app_ref" >&2; return 1; }
  if [[ "${catalogue_profile_enabled:-false}" == true ]]; then
    PUBLIC_APP_IMAGE="$(${PODMAN_BIN:-podman} image inspect "$public_ref" --format '{{.Id}}')" || return
    [[ -n "$PUBLIC_APP_IMAGE" ]] || { echo "Cannot resolve public image: $public_ref" >&2; return 1; }
    printf 'Production public image: %s -> %s\n' "$public_ref" "$PUBLIC_APP_IMAGE"
  fi
  export APP_IMAGE PUBLIC_APP_IMAGE
  printf 'Production internal image: %s -> %s\n' "$app_ref" "$APP_IMAGE"
}

verify_production_image() {
  local container="$1" expected="$2" actual
  actual="$(${PODMAN_BIN:-podman} inspect "$container" --format '{{.Image}}')" || return
  if [[ "$actual" != "$expected" ]]; then
    printf 'Production image verification failed for %s: expected %s, loaded %s\n' "$container" "$expected" "$actual" >&2
    return 1
  fi
  printf 'Verified production image for %s: %s\n' "$container" "$actual"
}

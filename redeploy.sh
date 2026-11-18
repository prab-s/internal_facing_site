#!/usr/bin/env bash
set -Ee -o pipefail

cd "$(dirname "$0")"

CURRENT_STEP="Loading deployment configuration"
DEPLOYMENT_INTERRUPTED=false
FAILURE_DETAIL=""
DEPLOYMENT_WARNINGS=()
finish_deployment() {
  local result=$?
  trap - EXIT ERR
  set +e
  if declare -F stop_compose_monitor >/dev/null; then
    stop_compose_monitor
  fi
  if (( result != 0 )); then
    if declare -F log_container_snapshot >/dev/null; then
      log_container_snapshot "Containers at failure"
    fi
    echo >&2
    echo "========== REDEPLOYMENT FAILED ==========" >&2
    echo "Failed step: ${CURRENT_STEP}" >&2
    echo "Exit code: ${result}" >&2
    [[ -z "$FAILURE_DETAIL" ]] || echo "$FAILURE_DETAIL" >&2
    if [[ "$DEPLOYMENT_INTERRUPTED" == true ]]; then
      echo "The previous stack has been stopped. Production may be offline or only partly started." >&2
    else
      echo "This attempt has not stopped the existing production containers or refreshed their templates." >&2
    fi
    echo "Resolve the error above, then rerun ./redeploy.sh." >&2
    echo "========================================" >&2
  else
    echo
    echo "========== REDEPLOYMENT SUCCEEDED =========="
    echo "Internal API: ${HEALTH_URL}"
    if [[ "$catalogue_profile_enabled" == true ]]; then
      echo "Customer-facing site: ${PUBLIC_HEALTH_URL}"
    else
      echo "Customer-facing site: disabled (catalogue profile is not enabled)"
    fi
  fi
  if (( ${#DEPLOYMENT_WARNINGS[@]} > 0 )); then
    echo "Deployment warnings:"
    printf '  - %s\n' "${DEPLOYMENT_WARNINGS[@]}"
  fi
  exit "$result"
}
trap finish_deployment EXIT
trap 'FAILURE_DETAIL="A command failed at redeploy.sh line ${LINENO}. See its error output above."' ERR
trap 'exit 130' INT
trap 'exit 143' TERM

ENV_FILE="${ENV_FILE:-.env.deploy}"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

COMPOSE_FILE="${COMPOSE_FILE:-deploy-compose.yml}"
COMPOSE_BIN="${COMPOSE_BIN:-podman compose}"
COMPOSE_VERBOSE_ARGS=(--verbose --no-ansi)
HEALTH_URL="${HEALTH_URL:-https://p2.bitrep.nz/api/health}"
PUBLIC_HEALTH_URL="${PUBLIC_HEALTH_URL:-http://localhost:8004/}"
HEALTH_TIMEOUT_SECONDS="${HEALTH_TIMEOUT_SECONDS:-30}"
COMPOSE_MONITOR_INTERVAL_SECONDS="${COMPOSE_MONITOR_INTERVAL_SECONDS:-5}"
PODMAN_BIN="${PODMAN_BIN:-podman}"
COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-${PWD##*/}}"
export COMPOSE_PROJECT_NAME
APP_DATA_VOLUME="${APP_DATA_VOLUME:-${COMPOSE_PROJECT_NAME}_fan_graphs_app_data}"
APP_TEMPLATES_VOLUME="${APP_TEMPLATES_VOLUME:-${COMPOSE_PROJECT_NAME}_fan_graphs_templates}"
ALPINE_IMAGE="${ALPINE_IMAGE:-docker.io/library/alpine:3.20}"
APP_IMAGE="${APP_IMAGE:-localhost/fan-graphs:latest}"
PUBLIC_APP_IMAGE="${PUBLIC_APP_IMAGE:-localhost/vent-tech-catalogue:latest}"
export APP_IMAGE PUBLIC_APP_IMAGE
source scripts/production_images.sh
COMPOSE_ARGS=(-f "${COMPOSE_FILE}")
LEGACY_PUBLIC_SERVICE_NAME="${LEGACY_PUBLIC_SERVICE_NAME:-vent-tech-catalogue.service}"
LEGACY_PUBLIC_CONTAINER_NAME="${LEGACY_PUBLIC_CONTAINER_NAME:-vent-tech-catalogue}"
REBUILD_STATE_DIR="${REBUILD_STATE_DIR:-.rebuild-state/redeploy}"
DEFAULT_PYTHON_BIN="python3"
if [[ -d .venv ]]; then
  DEFAULT_PYTHON_BIN=".venv/bin/python"
fi
PYTHON_BIN="${PYTHON_BIN:-$DEFAULT_PYTHON_BIN}"

timestamp() {
  date +"%Y-%m-%d %H:%M:%S"
}

log_step() {
  CURRENT_STEP="$1"
  echo
  echo "[$(timestamp)] ==> $1"
}

log_step_done() {
  echo "[$(timestamp)]     done"
}

if [[ -n "${COMPOSE_PROFILES:-}" ]]; then
  IFS=',' read -r -a _compose_profiles <<< "${COMPOSE_PROFILES}"
  for profile in "${_compose_profiles[@]}"; do
    profile="${profile// /}"
    if [[ -n "$profile" ]]; then
      COMPOSE_ARGS+=(--profile "$profile")
    fi
  done
fi

catalogue_profile_enabled=false
for profile in "${_compose_profiles[@]:-}"; do
  if [[ "${profile// /}" == "catalogue" ]]; then
    catalogue_profile_enabled=true
    break
  fi
done

fail_if_placeholder() {
  local name="$1"
  local value="$2"
  if [[ -z "$value" ]] || [[ "$value" == replace_with_* ]] || [[ "$value" == long_random_* ]]; then
    FAILURE_DETAIL="Environment variable ${name} is missing or still looks like a placeholder in ${ENV_FILE}."
    echo "$FAILURE_DETAIL" >&2
    exit 1
  fi
}

fail_if_placeholder "POSTGRES_PASSWORD" "${POSTGRES_PASSWORD:-}"
fail_if_placeholder "SESSION_SECRET" "${SESSION_SECRET:-}"
fail_if_placeholder "CMS_API_TOKEN" "${CMS_API_TOKEN:-}"
fail_if_placeholder "BOOTSTRAP_ADMIN_USERNAME" "${BOOTSTRAP_ADMIN_USERNAME:-}"
fail_if_placeholder "BOOTSTRAP_ADMIN_PASSWORD" "${BOOTSTRAP_ADMIN_PASSWORD:-}"

rebuild_public_graph_bundle_now() {
  if [[ ! -d frontend/node_modules ]]; then
    echo "[$(timestamp)] Skipping local customer-facing graph bundle rebuild because frontend/node_modules is missing."
    echo "[$(timestamp)] The container build will still rebuild it inside the public site image."
    return 0
  fi

  echo "[$(timestamp)] Rebuilding customer-facing graph bundle from shared chart source..."
  (cd frontend && node scripts/build_public_product_graph_renderer.mjs)
}

compute_rebuild_fingerprint() {
  "$PYTHON_BIN" scripts/rebuild_fingerprints.py "$1"
}

load_saved_fingerprint() {
  local state_file="$1"
  local previous=""
  if [[ -f "$state_file" ]]; then
    previous="$(<"$state_file")"
  fi
  printf '%s' "$previous"
}

rebuild_public_graph_bundle() {
  local fingerprint
  local state_file="${REBUILD_STATE_DIR}/public_graph_bundle.sha256"
  local previous=""

  fingerprint="$(compute_rebuild_fingerprint public_graph_bundle)"
  mkdir -p "$REBUILD_STATE_DIR"
  previous="$(load_saved_fingerprint "$state_file")"

  if [[ "$previous" == "$fingerprint" ]]; then
    echo "[$(timestamp)] Skipping local customer-facing graph bundle rebuild (unchanged)"
    return 0
  fi

  rebuild_public_graph_bundle_now
  printf '%s\n' "$fingerprint" > "$state_file"
}

log_step "Rebuilding the customer-facing graph bundle"
rebuild_public_graph_bundle
log_step_done

seed_app_data_volume_if_needed() {
  local source_has_data=0
  local data_dir
  for data_dir in data/product_images data/series_images data/product_graphs data/product_pdfs data/product_type_pdfs data/series_graphs data/series_pdfs data/backups; do
    if [[ -d "$data_dir" ]]; then
      source_has_data=1
      break
    fi
  done

  if [[ "$source_has_data" -eq 0 ]]; then
    return 0
  fi

  if ${PODMAN_BIN} volume inspect "${APP_DATA_VOLUME}" >/dev/null 2>&1; then
    if ${PODMAN_BIN} run --rm -v "${APP_DATA_VOLUME}:/target:Z" "${ALPINE_IMAGE}" sh -lc 'find /target -mindepth 1 -maxdepth 1 -print -quit | grep -q .'; then
      return 0
    fi
  fi

  if [[ -x ./migrate_prod_data_volume.sh ]]; then
    echo "[$(timestamp)] Seeding the PROD app data volume from the existing host data tree..."
    ./migrate_prod_data_volume.sh
  fi
}

refresh_templates_volume_from_image() {
  if ! ${PODMAN_BIN} volume inspect "${APP_TEMPLATES_VOLUME}" >/dev/null 2>&1; then
    ${PODMAN_BIN} volume create "${APP_TEMPLATES_VOLUME}" >/dev/null
  fi

  echo "[$(timestamp)] Refreshing the PROD template volume from the built app image..."
  ${PODMAN_BIN} run --rm -v "${APP_TEMPLATES_VOLUME}:/target:Z" "${ALPINE_IMAGE}" sh -lc 'rm -rf /target/* /target/.[!.]* /target/..?* 2>/dev/null || true'
  ${PODMAN_BIN} run --rm "${APP_IMAGE}" sh -lc "tar -C /app/templates -cf - ." | ${PODMAN_BIN} run --rm -i -v "${APP_TEMPLATES_VOLUME}:/target:Z" "${ALPINE_IMAGE}" tar -xf - -C /target
}

verify_template_assets() {
  local target="$1"
  local output
  local mounts=()
  if [[ "$target" == volume ]]; then
    mounts=(-v "${APP_TEMPLATES_VOLUME}:/app/templates:ro,Z")
  fi
  if output="$(${PODMAN_BIN} run --rm -i "${mounts[@]}" "${APP_IMAGE}" python - /app/templates < scripts/validate_deploy_templates.py 2>&1)"; then
    echo "$output"
  else
    FAILURE_DETAIL="$output"
    echo "$output" >&2
    exit 1
  fi
}

stop_legacy_public_service() {
  local systemctl_cmd=""
  local stop_failed=0

  if [[ "${EUID:-$(id -u)}" -eq 0 ]] && command -v systemctl >/dev/null 2>&1; then
    systemctl_cmd="systemctl"
  elif command -v sudo >/dev/null 2>&1; then
    systemctl_cmd="sudo systemctl"
  fi

  if [[ -n "$systemctl_cmd" ]] && $systemctl_cmd is-active --quiet "$LEGACY_PUBLIC_SERVICE_NAME" 2>/dev/null; then
    echo "[$(timestamp)] Stopping legacy public service ${LEGACY_PUBLIC_SERVICE_NAME}..."
    if ! $systemctl_cmd stop "$LEGACY_PUBLIC_SERVICE_NAME"; then
      stop_failed=1
    fi
  fi

  if ${PODMAN_BIN} container exists "$LEGACY_PUBLIC_CONTAINER_NAME" >/dev/null 2>&1; then
    echo "[$(timestamp)] Removing legacy public container ${LEGACY_PUBLIC_CONTAINER_NAME}..."
    ${PODMAN_BIN} rm -f "$LEGACY_PUBLIC_CONTAINER_NAME" >/dev/null 2>&1 || true
  fi

  if ss -ltn "( sport = :8004 )" 2>/dev/null | tail -n +2 | grep -q .; then
    echo
    echo "Port 8004 is still in use after trying to stop the legacy public service."
    if [[ "$stop_failed" -ne 0 ]]; then
      echo "The attempt to stop ${LEGACY_PUBLIC_SERVICE_NAME} failed."
    fi
    echo "Stop the old vent-tech-catalogue service first, then rerun redeploy.sh."
    exit 1
  fi
}

wait_for_url() {
  local url="$1"
  local label="$2"
  local timeout="$3"
  local elapsed=0

  echo "[$(timestamp)] Waiting for ${label} at ${url} ..."
  until curl -sf "$url" >/dev/null; do
    sleep 1
    elapsed=$((elapsed + 1))
    if (( elapsed % 5 == 0 )); then
      echo "[$(timestamp)]   still waiting after ${elapsed}s..."
    fi
    if (( elapsed >= timeout )); then
      echo
  echo "[$(timestamp)] ${label} did not become ready within ${timeout}s."
  echo
  ${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" ps || true
      echo
      echo "Recent app logs:"
      ${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" logs --tail=80 app || true
      echo
      echo "Recent customer-facing logs:"
      ${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" logs --tail=80 customer_facing || true
      exit 1
    fi
  done
}

wait_for_container_health() {
  local container_name="$1"
  local timeout="${2:-120}"
  local elapsed=0

  echo "[$(timestamp)] Waiting for ${container_name} to become healthy ..."
  until status="$(${PODMAN_BIN} inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}running{{end}}' "$container_name" 2>/dev/null || true)"; [[ "$status" == "healthy" || "$status" == "running" ]]; do
    sleep 1
    elapsed=$((elapsed + 1))
    if (( elapsed % 5 == 0 )); then
      echo "[$(timestamp)]   still waiting after ${elapsed}s..."
    fi
    if (( elapsed >= timeout )); then
      echo
      echo "[$(timestamp)] ${container_name} did not become healthy within ${timeout}s."
      echo
      ${PODMAN_BIN} inspect "$container_name" || true
      exit 1
    fi
  done
}

wait_for_maintenance_job() {
  local job_id="$1"
  local cookie_jar="$2"
  local timeout="${3:-600}"
  local elapsed=0
  local status=""
  local job_json=""
  local progress_message=""

  echo "[$(timestamp)] Waiting for maintenance job ${job_id} ..."
  while true; do
    job_json="$(curl -fsS -b "$cookie_jar" "${HEALTH_URL%/api/health}/api/maintenance/jobs/${job_id}")"
    status="$(python3 -c 'import json,sys; print(json.loads(sys.stdin.read()).get("status",""))' <<<"$job_json")"
    progress_message="$(python3 -c 'import json,sys; print(json.loads(sys.stdin.read()).get("progress_message") or "")' <<<"$job_json")"
    if [[ -n "$progress_message" ]]; then
      echo "[$(timestamp)]   ${progress_message}"
    fi

    if [[ "$status" == "completed" ]]; then
      return 0
    fi
    if [[ "$status" == "failed" ]]; then
      echo
      echo "[$(timestamp)] Maintenance job ${job_id} failed."
      exit 1
    fi

    sleep 1
    elapsed=$((elapsed + 1))
    if (( elapsed >= timeout )); then
      echo
      echo "[$(timestamp)] Maintenance job ${job_id} did not complete within ${timeout}s."
      exit 1
    fi
  done
}

log_container_snapshot() {
  local label="$1"
  echo "[$(timestamp)] ${label}"
  ${PODMAN_BIN} ps -a --filter name=fan-graphs --filter name=vent-tech-catalogue --filter name=postgres --format 'table {{.Names}}\t{{.Status}}\t{{.Image}}' || true
  for container_name in fan-graphs-postgres fan-graphs-app vent-tech-catalogue; do
    if ${PODMAN_BIN} container exists "$container_name" >/dev/null 2>&1; then
      ${PODMAN_BIN} inspect --format "[$(timestamp)] {{.Name}} state={{.State.Status}} exit={{.State.ExitCode}} health={{if .State.Health}}{{.State.Health.Status}}{{else}}n/a{{end}}" "$container_name" || true
    fi
  done
}

COMPOSE_MONITOR_STOP_FILE=""
COMPOSE_MONITOR_PID=""
COMPOSE_LOG_FOLLOW_PIDS=()

start_log_follower() {
  local container_name="$1"
  local stop_file="$2"
  (
    while [[ ! -f "$stop_file" ]]; do
      if ${PODMAN_BIN} container exists "$container_name" >/dev/null 2>&1; then
        echo "[$(timestamp)] Following logs for ${container_name}"
        exec ${PODMAN_BIN} logs --since=0 --follow "$container_name"
      fi
      sleep 1
    done
  ) &
  COMPOSE_LOG_FOLLOW_PIDS+=($!)
}

start_compose_monitor() {
  COMPOSE_MONITOR_STOP_FILE="$(mktemp)"
  rm -f "$COMPOSE_MONITOR_STOP_FILE"
  start_log_follower fan-graphs-postgres "$COMPOSE_MONITOR_STOP_FILE"
  start_log_follower fan-graphs-app "$COMPOSE_MONITOR_STOP_FILE"
  start_log_follower vent-tech-catalogue "$COMPOSE_MONITOR_STOP_FILE"
  (
    while [[ ! -f "$COMPOSE_MONITOR_STOP_FILE" ]]; do
      echo "[$(timestamp)] compose monitor snapshot"
      log_container_snapshot "Current containers"
      sleep "${COMPOSE_MONITOR_INTERVAL_SECONDS}"
    done
  ) &
  COMPOSE_MONITOR_PID=$!
}

stop_compose_monitor() {
  if [[ -n "$COMPOSE_MONITOR_STOP_FILE" ]]; then
    touch "$COMPOSE_MONITOR_STOP_FILE"
  fi
  for pid in "${COMPOSE_LOG_FOLLOW_PIDS[@]:-}"; do
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  done
  COMPOSE_LOG_FOLLOW_PIDS=()
  if [[ -n "$COMPOSE_MONITOR_PID" ]]; then
    wait "$COMPOSE_MONITOR_PID" 2>/dev/null || true
  fi
  if [[ -n "$COMPOSE_MONITOR_STOP_FILE" ]]; then
    rm -f "$COMPOSE_MONITOR_STOP_FILE"
  fi
  COMPOSE_MONITOR_STOP_FILE=""
  COMPOSE_MONITOR_PID=""
}


compose_build_with_retry() {
  local attempt=1
  local max_attempts=2

  while (( attempt <= max_attempts )); do
    if ${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" "${COMPOSE_VERBOSE_ARGS[@]}" build --pull-always --no-cache; then
      return 0
    fi

    if (( attempt == max_attempts )); then
      return 1
    fi

    echo
    echo "[$(timestamp)] Build attempt ${attempt} failed; retrying in 5 seconds..."
    sleep 5
    attempt=$((attempt + 1))
  done
}

remove_if_exists() {
  local container_name="$1"
  local output result exists_result
  if ${PODMAN_BIN} container exists "$container_name" >/dev/null 2>&1; then
    echo "[$(timestamp)] Removing existing container ${container_name}..."
    if output="$(${PODMAN_BIN} rm -f "$container_name" 2>&1)"; then
      return 0
    else
      result=$?
    fi
    echo "$output" >&2
    # Ubuntu's pasta AppArmor profile may reject SIGTERM after Podman has
    # already removed the container. Continue only for this exact condition
    # and only when Podman explicitly confirms the container no longer exists.
    if [[ "$output" == *"rootless netns: kill network process: permission denied"* ]]; then
      if ${PODMAN_BIN} container exists "$container_name" >/dev/null 2>&1; then
        exists_result=0
      else
        exists_result=$?
      fi
      if [[ "$exists_result" == 1 ]]; then
        DEPLOYMENT_WARNINGS+=("${container_name} was removed, but Podman reported an AppArmor/pasta network cleanup error. Host policy still needs repair.")
        echo "WARNING: Container removal confirmed; continuing despite the network cleanup error." >&2
        return 0
      fi
    fi
    FAILURE_DETAIL="Could not confirm safe removal of ${container_name}: ${output}"
    exit "$result"
  fi
}

echo "[$(timestamp)] Starting redeploy"
log_step "Pulling the configured PostgreSQL image"
${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" "${COMPOSE_VERBOSE_ARGS[@]}" pull postgres
log_step_done

if [[ "${DEPLOY_USE_PREBUILT_IMAGES:-0}" == "1" ]]; then
  log_step "Checking tested prebuilt application images"
  ${PODMAN_BIN} image exists "${APP_IMAGE}"
  if [[ ",${COMPOSE_PROFILES:-}," == *",catalogue,"* ]]; then
    ${PODMAN_BIN} image exists "${PUBLIC_APP_IMAGE:-localhost/vent-tech-catalogue:latest}"
  fi
  log_step_done
else
  log_step "Building images with compose before stopping production"
  compose_build_with_retry
  log_step_done
fi

log_step "Resolving production application image IDs"
resolve_production_images
log_step_done

log_step "Validating templates in the built app image"
verify_template_assets image
log_step_done

log_step "Checking whether the app data volume needs seeding"
seed_app_data_volume_if_needed
log_step_done

log_step "Stopping the previous production stack"
DEPLOYMENT_INTERRUPTED=true
stop_legacy_public_service
log_step_done

log_step "Removing any existing app containers"
remove_if_exists vent-tech-catalogue
remove_if_exists fan-graphs-app
remove_if_exists fan-graphs-postgres
log_step_done

log_step "Bringing the old compose stack down"
${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" "${COMPOSE_VERBOSE_ARGS[@]}" down --remove-orphans
log_step_done

log_step "Refreshing the template volume"
refresh_templates_volume_from_image
verify_template_assets volume
log_step_done

log_step "Pruning dangling images"
podman image prune -f >/dev/null 2>&1 || true
log_step_done

log_step "Starting the database service"
${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" "${COMPOSE_VERBOSE_ARGS[@]}" up -d postgres
wait_for_container_health fan-graphs-postgres "${HEALTH_TIMEOUT_SECONDS}"
log_step_done

log_step "Preparing the deployment database schema"
./migrate_db.sh --deploy
log_step_done

log_step "Starting the internal application service"
start_compose_monitor
if ${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" "${COMPOSE_VERBOSE_ARGS[@]}" up -d --force-recreate app; then
  compose_up_exit_code=0
else
  compose_up_exit_code=$?
fi
if [[ "${compose_up_exit_code:-0}" -ne 0 ]]; then
  stop_compose_monitor
  echo "[$(timestamp)] Starting the internal application service failed with exit code ${compose_up_exit_code}."
  exit "${compose_up_exit_code}"
fi
log_step_done

log_step "Verifying the internal production image"
verify_production_image fan-graphs-app "$APP_IMAGE"
log_step_done

log_step "Waiting for the internal API to become healthy"
wait_for_url "${HEALTH_URL}" "Internal Facing API" "${HEALTH_TIMEOUT_SECONDS}"
log_step_done

if [[ "$catalogue_profile_enabled" == true ]]; then
  log_step "Starting the customer-facing service after the internal API is healthy"
  if ${COMPOSE_BIN} "${COMPOSE_ARGS[@]}" "${COMPOSE_VERBOSE_ARGS[@]}" up -d --force-recreate customer_facing; then
    compose_up_exit_code=0
  else
    compose_up_exit_code=$?
  fi
  if [[ "${compose_up_exit_code:-0}" -ne 0 ]]; then
    stop_compose_monitor
    echo "[$(timestamp)] Starting the customer-facing service failed with exit code ${compose_up_exit_code}."
    exit "${compose_up_exit_code}"
  fi
  log_step_done

  log_step "Verifying the public production image"
  verify_production_image vent-tech-catalogue "$PUBLIC_APP_IMAGE"
  log_step_done

  log_step "Waiting for the customer-facing site to become healthy"
  wait_for_url "${PUBLIC_HEALTH_URL}" "Customer-facing site" "${HEALTH_TIMEOUT_SECONDS}"
  log_step_done
else
  echo "[$(timestamp)] Customer-facing service is disabled because the catalogue compose profile is not enabled."
fi

stop_compose_monitor
log_container_snapshot "Container snapshot after compose up"

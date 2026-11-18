#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f "${ENV_FILE:-.env.deploy}" ]]; then
  set -a
  source "${ENV_FILE:-.env.deploy}"
  set +a
fi
source scripts/production_images.sh
# The persistent service always starts the full production catalogue stack.
catalogue_profile_enabled=true
resolve_production_images
# No implicit build or pull: deploy builds current source before promotion.
# Missing images fail before the existing stack is changed.
${COMPOSE_BIN:-podman compose} -f "${COMPOSE_FILE:-deploy-compose.yml}" --profile catalogue up -d --no-build --force-recreate app customer_facing
verify_production_image fan-graphs-app "$APP_IMAGE"
verify_production_image vent-tech-catalogue "$PUBLIC_APP_IMAGE"

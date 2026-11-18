"""Production startup checks against a fake runtime; never touch production."""
import os
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def start(tmp_path, failure=''):
    shutil.copytree(ROOT / 'scripts', tmp_path / 'scripts')
    runtime = tmp_path / 'runtime'
    runtime.write_text('''#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$CALLS"
if [[ "$1 $2" == 'image inspect' ]]; then
  [[ "$FAILURE" != missing ]] || exit 42
  echo "sha256:$3"
elif [[ "$1" == inspect ]]; then
  if [[ "$FAILURE" == mismatch ]]; then echo sha256:old
  elif [[ "$2" == fan-graphs-app ]]; then echo "$APP_IMAGE"
  else echo "$PUBLIC_APP_IMAGE"; fi
fi
''')
    runtime.chmod(0o755)
    env = dict(os.environ, ENV_FILE='missing', PODMAN_BIN=str(runtime),
               COMPOSE_BIN=str(runtime), CALLS=str(tmp_path / 'calls'), FAILURE=failure,
               APP_IMAGE='app:latest', PUBLIC_APP_IMAGE='public:latest')
    result = subprocess.run(['bash', str(tmp_path / 'scripts/start_production.sh')],
                            env=env, capture_output=True, text=True)
    return result, (tmp_path / 'calls').read_text()


def test_start_resolves_tags_and_verifies_both_containers(tmp_path):
    result, calls = start(tmp_path)
    assert result.returncode == 0, result.stderr
    assert 'up -d --no-build --force-recreate app customer_facing' in calls
    assert calls.index('image inspect public:latest') < calls.index(' up ')
    assert 'Verified production image for fan-graphs-app: sha256:app:latest' in result.stdout
    assert 'Verified production image for vent-tech-catalogue: sha256:public:latest' in result.stdout


def test_missing_images_fail_before_compose(tmp_path):
    result, calls = start(tmp_path, 'missing')
    assert result.returncode == 42
    assert ' up ' not in calls


def test_loaded_image_mismatch_fails_startup(tmp_path):
    result, _ = start(tmp_path, 'mismatch')
    assert result.returncode != 0
    assert 'image verification failed' in result.stderr

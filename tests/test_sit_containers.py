import os
from pathlib import Path
import shutil
import subprocess

import pytest

ROOT = Path(__file__).resolve().parents[1]


def launch(tmp_path, monkeypatch, *, candidate=False, same_database=False, detached=True, fail_start=False, mode=None, stale_env=False, fail_build=False, mismatch=False):
    (tmp_path / 'scripts').mkdir()
    shutil.copy(ROOT / 'scripts/run_sit_containers.sh', tmp_path / 'scripts')
    (tmp_path / '.env.sit').write_text("DATABASE_URL='postgresql://test:password@127.0.0.1:5432/" + ('prod' if same_database else 'sit') + "'\n")
    (tmp_path / '.env.deploy').write_text('DATABASE_URL=postgresql://test:password@postgres:5432/prod\n')
    if stale_env:
        with (tmp_path / '.env.sit').open('a') as file:
            file.write('SIT_APP_IMAGE=app:stale\nSIT_PUBLIC_IMAGE=public:stale\n')
    executable = tmp_path / 'podman'
    executable.write_text('''#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$TEST_CALLS"
if [[ "$1" == build ]]; then
  [[ "$FAIL_BUILD" != 1 ]] || exit 43
elif [[ "$1 $2" == 'image inspect' ]]; then
  if [[ "$3" == sha256:* ]]; then echo "$3"; else echo "sha256:$3"; fi
elif [[ "$1" == inspect ]]; then
  case "$2" in
    fan-graphs-sit-app) [[ "$MISMATCH" != 1 ]] && echo "$SIT_APP_IMAGE" || echo sha256:stale ;;
    vent-tech-catalogue-sit) echo "$SIT_PUBLIC_IMAGE" ;;
    *) echo "sha256:$2" ;;
  esac
else
  if [[ "$*" == *" up "* && "$FAIL_START" == 1 ]]; then exit 42; fi
  printf '%s\\n' "$SIT_APP_IMAGE" "$SIT_PUBLIC_IMAGE" "$SIT_CONTAINER_DATABASE_URL" "$*" > "$TEST_OUTPUT"
fi
''')
    executable.chmod(0o755)
    env = os.environ.copy()
    for key in ['SIT_APP_IMAGE', 'SIT_PUBLIC_IMAGE', 'ENV_FILE', 'SIT_IMAGE_MODE']:
        env.pop(key, None)
    env['PATH'] = str(tmp_path) + os.pathsep + env['PATH']
    env['TEST_OUTPUT'] = str(tmp_path / 'output')
    env['TEST_CALLS'] = str(tmp_path / 'calls')
    env['FAIL_START'] = '1' if fail_start else '0'
    env['FAIL_BUILD'] = '1' if fail_build else '0'
    env['MISMATCH'] = '1' if mismatch else '0'
    if mode:
        env['SIT_IMAGE_MODE'] = mode
    if candidate:
        env.update(SIT_APP_IMAGE='app:candidate', SIT_PUBLIC_IMAGE='public:candidate')
    result = subprocess.run(['bash', str(tmp_path / 'scripts/run_sit_containers.sh')] + (['-d'] if detached else []), env=env, capture_output=True, text=True)
    output = (tmp_path / 'output').read_text() if (tmp_path / 'output').exists() else ''
    return result, output


@pytest.mark.parametrize('candidate', [False, True])
def test_sit_uses_exact_images_and_its_own_database(tmp_path, monkeypatch, candidate):
    result, output = launch(tmp_path, monkeypatch, candidate=candidate)
    assert result.returncode == 0, result.stderr
    assert ('sha256:app:candidate' if candidate else 'sha256:localhost/fan-graphs:sit-current') in output
    assert ('sha256:public:candidate' if candidate else 'sha256:localhost/vent-tech-catalogue:sit-current') in output
    assert 'postgresql://test:password@host.containers.internal:5432/sit' in output
    assert '-p fan-graphs-sit -f sit-compose.yml up --remove-orphans -d' in output


def test_sit_refuses_production_database(tmp_path, monkeypatch):
    result, output = launch(tmp_path, monkeypatch, same_database=True)
    assert result.returncode != 0
    assert 'database names must differ' in result.stderr
    assert not output


def test_foreground_starts_detached_then_follows_logs_and_stops(tmp_path, monkeypatch):
    result, _ = launch(tmp_path, monkeypatch, detached=False)
    assert result.returncode == 0, result.stderr
    calls = (tmp_path / 'calls').read_text()
    assert 'up --remove-orphans --detach' in calls
    assert 'logs --follow --tail=50' in calls
    assert calls.index('up --remove-orphans --detach') < calls.index('logs --follow --tail=50')
    assert calls.index('logs --follow --tail=50') < calls.index(' stop')


def test_start_failure_is_returned_without_attaching(tmp_path, monkeypatch):
    result, _ = launch(tmp_path, monkeypatch, detached=False, fail_start=True)
    assert result.returncode == 42
    calls = (tmp_path / 'calls').read_text()
    assert 'logs --follow' not in calls
    assert ' stop' not in calls


def test_source_builds_before_launch_and_ignores_stale_saved_candidates(tmp_path, monkeypatch):
    result, output = launch(tmp_path, monkeypatch, stale_env=True)
    assert result.returncode == 0, result.stderr
    calls = (tmp_path / 'calls').read_text()
    assert 'app:stale' not in calls
    assert calls.index('build -t localhost/fan-graphs:sit-current') < calls.index(' up ')
    assert calls.index('build -t localhost/vent-tech-catalogue:sit-current') < calls.index(' up ')
    assert 'Verified: both SIT containers' in result.stdout


def test_build_failure_leaves_existing_sit_containers_untouched(tmp_path, monkeypatch):
    result, _ = launch(tmp_path, monkeypatch, fail_build=True)
    assert result.returncode == 43
    assert ' up ' not in (tmp_path / 'calls').read_text()


def test_production_mode_requires_resolving_deployed_images_without_building(tmp_path, monkeypatch):
    result, output = launch(tmp_path, monkeypatch, mode='production')
    assert result.returncode == 0, result.stderr
    assert 'sha256:fan-graphs-app' in output
    assert 'sha256:vent-tech-catalogue' in output
    assert 'build -t' not in (tmp_path / 'calls').read_text()


def test_running_image_mismatch_fails_the_launch(tmp_path, monkeypatch):
    result, _ = launch(tmp_path, monkeypatch, mismatch=True)
    assert result.returncode != 0
    assert 'image verification failed' in result.stderr

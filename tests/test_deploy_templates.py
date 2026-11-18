"""Deployment checks that never invoke the real container runtime."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class DeploymentTests(unittest.TestCase):
    def test_registry_assets(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copytree(ROOT / 'templates', root / 'templates')
            command = ['python3', str(ROOT / 'scripts/validate_deploy_templates.py'), str(root / 'templates')]
            self.assertEqual(subprocess.run(command, capture_output=True).returncode, 0)
            (root / 'templates/product/final-1/template.css').unlink()
            result = subprocess.run(command, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('product/final-1/template.css', result.stderr)

    def run_deploy(self, failure, prebuilt=False):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copy(ROOT / 'redeploy.sh', root)
            shutil.copytree(ROOT / 'scripts', root / 'scripts')
            runtime = root / 'runtime'
            runtime.write_text('''#!/usr/bin/env bash
echo "$*" >> "$CALLS"
if [[ "$*" == *build* && "$FAILURE" == build ]]; then exit 23; fi
if [[ "$*" == *"python -"* ]]; then
  cat >/dev/null
  if [[ "$FAILURE" == templates ]]; then
    echo "Missing template assets: product/final-1/template.css" >&2
    exit 1
  fi
fi
if [[ "$1" == container ]]; then
  if [[ "$3" == fan-graphs-postgres && "$FAILURE" == removal* ]]; then
    if [[ "$FAILURE" == removal_stuck || ! -f "${CALLS}.removed" ]]; then exit 0; fi
  fi
  exit 1
fi
if [[ "$1" == rm && "$FAILURE" == removal* ]]; then
  touch "${CALLS}.removed"
  echo "rootless netns: kill network process: permission denied" >&2
  exit 125
fi
if [[ "$1 $2" == 'image inspect' ]]; then
  [[ "$FAILURE" != missing_image ]] || exit 44
  echo "sha256:$3"
fi
if [[ "$1" == inspect ]]; then
  if [[ "$*" == *"{{.Image}}"* ]]; then
    if [[ "$FAILURE" == wrong_image ]]; then echo sha256:stale
    elif [[ "$2" == fan-graphs-app ]]; then echo "$APP_IMAGE"
    else echo "$PUBLIC_APP_IMAGE"; fi
  else echo healthy; fi
fi
if [[ "$*" == *"up -d postgres"* && "$FAILURE" == database ]]; then exit 24; fi
if [[ "$*" == *"tar -xf"* ]]; then cat >/dev/null; fi
exit 0
''')
            runtime.chmod(0o755)
            for name, content in [('curl', 'exit 0'), ('ss', 'echo State'), ('systemctl', 'exit 1'), ('sudo', 'exit 1'), ('podman', 'exit 0'), ('sleep', 'exit 0')]:
                path = root / name
                path.write_text('#!/bin/sh\n' + content + '\n')
                path.chmod(0o755)
            migrate = root / 'migrate_db.sh'
            migrate.write_text('#!/bin/sh\nexit 0\n')
            migrate.chmod(0o755)
            env = dict(os.environ, PATH=f'{root}:' + os.environ['PATH'], ENV_FILE='missing',
                       COMPOSE_BIN=str(runtime), PODMAN_BIN=str(runtime), PYTHON_BIN='/bin/echo',
                       POSTGRES_PASSWORD='test', SESSION_SECRET='test', CMS_API_TOKEN='test',
                       BOOTSTRAP_ADMIN_USERNAME='test', BOOTSTRAP_ADMIN_PASSWORD='test',
                       COMPOSE_PROFILES='catalogue', FAILURE=failure, CALLS=str(root / 'calls'),
                       DEPLOY_USE_PREBUILT_IMAGES='1' if prebuilt else '0')
            result = subprocess.run(['bash', str(root / 'redeploy.sh')], env=env,
                                    capture_output=True, text=True, timeout=15)
            return result, (root / 'calls').read_text()

    def test_preflight_failures_preserve_stack_and_report(self):
        for failure in ('build', 'templates'):
            with self.subTest(failure=failure):
                result, calls = self.run_deploy(failure)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('REDEPLOYMENT FAILED', result.stderr)
                self.assertIn('has not stopped', result.stderr)
                self.assertNotIn('down --remove-orphans', calls)
                self.assertNotIn('rm -f', calls)
                if failure == 'templates':
                    self.assertIn('Missing template assets', result.stderr)

    def test_post_shutdown_failure_reports_outage(self):
        result, _ = self.run_deploy('database')
        self.assertEqual(result.returncode, 24)
        self.assertIn('Failed step: Starting the database service', result.stderr)
        self.assertIn('Production may be offline', result.stderr)

    def test_network_cleanup_error_after_confirmed_removal(self):
        result, _ = self.run_deploy('removal_gone')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn('Deployment warnings:', result.stdout)
        self.assertIn('Host policy still needs repair', result.stdout)

    def test_network_cleanup_error_with_remaining_container_aborts(self):
        result, calls = self.run_deploy('removal_stuck')
        self.assertEqual(result.returncode, 125)
        self.assertIn('Could not confirm safe removal', result.stderr)
        self.assertNotIn('up -d postgres', calls)

    def test_prebuilt_deploy_preserves_tested_images(self):
        result, calls = self.run_deploy('none', prebuilt=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertNotIn('build --', calls)
        self.assertIn('image exists localhost/fan-graphs:latest', calls)
        self.assertIn('image exists localhost/vent-tech-catalogue:latest', calls)
        self.assertLess(calls.index('image exists'), calls.index('down --remove-orphans'))

    def test_missing_image_preserves_running_production(self):
        result, calls = self.run_deploy('missing_image')
        self.assertEqual(result.returncode, 44)
        self.assertNotIn('down --remove-orphans', calls)

    def test_wrong_loaded_image_fails_deployment(self):
        result, _ = self.run_deploy('wrong_image')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('image verification failed', result.stderr)

    def test_success_and_order(self):
        result, calls = self.run_deploy('none')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn('REDEPLOYMENT SUCCEEDED', result.stdout)
        self.assertLess(calls.index('pull postgres'), calls.index('build --pull-always --no-cache'))
        self.assertLess(calls.index('build --pull-always --no-cache'), calls.index('down --remove-orphans'))
        self.assertLess(calls.index('python - /app/templates'), calls.index('down --remove-orphans'))
        self.assertLess(calls.index('down --remove-orphans'), calls.index('tar -C /app/templates'))


if __name__ == '__main__':
    unittest.main()

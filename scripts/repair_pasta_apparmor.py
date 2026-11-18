#!/usr/bin/env python3
"""Allow Podman's observed SIGTERM cleanup; validate first and back up changes.

Run --check as the normal user; apply with sudo python3 scripts/repair_pasta_apparmor.py.
Only the pasta profile is reloaded. No containers or application data are changed.
"""
import argparse
from datetime import datetime, timezone
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

PROFILE = Path('/etc/apparmor.d/usr.bin.pasta')
LOCAL = Path('/etc/apparmor.d/local/usr.bin.pasta')
RULE = 'signal (receive) set=(term) peer=podman,'
INCLUDE = 'include if exists <local/usr.bin.pasta>'


def candidate(profile, local):
    if not re.search(r'^\s*profile pasta\s', profile, re.M):
        raise RuntimeError('Expected the named pasta profile; refusing to edit another policy.')
    if not re.search(r'^\s*#?include(?: if exists)?\s+<local/usr\.bin\.pasta>', profile, re.M):
        end = profile.rfind('}')
        if end < 0:
            raise RuntimeError('Cannot locate the end of the pasta profile.')
        profile = profile[:end] + '  # Site-specific additions for rootless Podman cleanup.\n  ' + INCLUDE + '\n' + profile[end:]
    if RULE not in local:
        local = local.rstrip() + '\n\n# Allow Podman to stop its rootless network helper.\n' + RULE + '\n'
    return profile, local


def atomic_write(path, content, mode):
    fd, name = tempfile.mkstemp(prefix='.' + path.name, dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as handle:
            handle.write(content)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(name, mode)
        os.replace(name, path)
    finally:
        Path(name).unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compile proposed policy without changing files or loaded policy.')
    args = parser.parse_args()
    if not args.check and os.geteuid() != 0:
        parser.error('Administrator privileges required: sudo python3 scripts/repair_pasta_apparmor.py')
    apparmor_parser = shutil.which('apparmor_parser') or '/usr/sbin/apparmor_parser'
    original = PROFILE.read_text()
    local_existed = LOCAL.exists()
    old_local = LOCAL.read_text() if local_existed else ''
    profile, local = candidate(original, old_local)
    with tempfile.TemporaryDirectory(prefix='pasta-policy-check-') as temp:
        staged_local = Path(temp) / 'local-pasta'
        staged_local.write_text(local)
        staged_profile = Path(temp) / 'pasta'
        staged_profile.write_text(re.sub(
            r'#?include(?: if exists)?\s+<local/usr\.bin\.pasta>',
            f'include "{staged_local}"', profile))
        subprocess.run([apparmor_parser, '-Q', '-K', '-b', '/etc/apparmor.d', str(staged_profile)], check=True)
    print('Proposed pasta policy compiled successfully.', flush=True)
    if args.check:
        print('No host files or loaded profiles changed.')
        return
    backup = Path('/var/backups/fan-graphs-apparmor-pasta') / datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup.mkdir(parents=True, mode=0o700)
    shutil.copy2(PROFILE, backup / 'usr.bin.pasta')
    if local_existed:
        shutil.copy2(LOCAL, backup / 'local.usr.bin.pasta')
    else:
        (backup / 'local-was-absent').touch()
    print(f'Backup: {backup}', flush=True)
    profile_mode = PROFILE.stat().st_mode & 0o777
    local_mode = LOCAL.stat().st_mode & 0o777 if local_existed else 0o644
    try:
        atomic_write(LOCAL, local, local_mode)
        atomic_write(PROFILE, profile, profile_mode)
        subprocess.run([apparmor_parser, '-r', '-K', str(PROFILE)], check=True)
    except Exception:
        atomic_write(PROFILE, original, profile_mode)
        if local_existed:
            atomic_write(LOCAL, old_local, local_mode)
        else:
            LOCAL.unlink(missing_ok=True)
        subprocess.run([apparmor_parser, '-r', '-K', str(PROFILE)], check=False)
        raise
    print('Applied and reloaded pasta policy. Existing containers were not restarted.')


if __name__ == '__main__':
    main()

# Dependency version audit — 18 November 2026

Read-only audit of running application containers, local interpreters and node_modules, requirements, lockfile, Containerfiles and launch scripts. Registry freshness checked against PyPI JSON, npm outdated, and PostgreSQL's official version policy. No packages, images or deployments were upgraded.

## Environments

Production internal API uses `fan-graphs-app`; public site uses `vent-tech-catalogue`. Both run Python 3.13.18. No SIT API/frontend processes were running at inspection time. The default `run_sit.sh` launch uses host Python 3.14.4: the `.venv` exists but lacks the dependencies tested by the launch script, so it falls back to `python3`. Both SIT services use that same interpreter. SIT also uses host Node 22.22.1, whereas the production app image contains Node 22.23.5.

| Package | Default SIT host | Production internal | Production public | Latest PyPI release checked |
|---|---|---|---|---|
| FastAPI | 0.115.6 | 0.115.6 | 0.163.2 | 0.163.2 |
| Uvicorn | 0.32.1 | 0.32.1 | 0.54.0 | 0.54.0 |
| Starlette | 0.41.3 | 0.41.3 | 1.10.0 | Not checked directly |
| SQLAlchemy | 2.0.45 | 2.1.9 | Not installed | 2.1.9 |
| Alembic | 1.18.4 | 1.20.1 | Not installed | 1.20.1 |
| Pydantic | 2.12.5 | 2.14.3 | 2.14.3 | 2.14.3 |
| python-multipart | 0.0.20 | 0.0.34 | 0.0.34 | 0.0.34 |
| Pillow | 12.1.1 | 13.0.0 | Not installed | 13.0.0 |
| cryptography | 46.0.5 | 50.0.2 | Not installed | 50.0.2 |
| pypdf | 6.11.0 | 7.1.0 | Not installed | 7.1.0 |
| reportlab | 4.5.1 | 5.1.0 | Not installed | 5.1.0 |
| HTTPX | 0.28.1 | 0.28.1 | 0.28.1 | 0.28.1 |

Different services may legitimately use different dependency sets. The important drift is between each service's SIT and production environment. Here the public SIT runtime also inherits the backend's older pinned web stack, unlike the public production container.

`pip check` passes in both production containers. Host `pip check` reports `standard-asynchat 3.13.0 requires standard-asyncore, which is not installed`; this is an environment inconsistency, not evidence that the catalogue itself imports that package.

## Frontend

All 21 declared direct frontend dependencies match across local node_modules, the committed package-lock.json and the production app's node_modules. This is good reproducibility, but several are outdated.

| Package | Installed/locked | Newest within declared range | Latest registry release |
|---|---|---|---|
| ECharts | 5.6.0 | 5.6.0 | 6.1.0 |
| Svelte | 5.55.0 | 5.57.3 | 5.57.3 |
| SvelteKit | 2.55.0 | 2.70.4 | 3.3.1 |
| Vite | 5.4.21 | 5.4.21 | 8.3.8 |
| Svelte Vite plugin | 4.0.4 | 4.0.4 | 7.3.1 |
| Bootstrap | 5.3.8 | 5.3.9 | 5.3.9 |
| sharp | 0.34.5 | 0.34.5 | 0.35.5 |
| grapesjs | 0.22.15 | 0.22.16 | 0.23.9 |

Other available updates include CodeMirror modules, Lezer highlight and the static adapter. Updating only within current ranges will not reach every latest release.

A separate graph-specific mismatch exists: the public site's committed `customer_facing/app/static/js/echarts.min.js` reports **5.6.1**, while the internal renderer's installed ECharts is **5.6.0**. The deployed public file matches the workspace copy. The public Containerfile only copies this static file, so changing package-lock.json will not automatically refresh it.

## PostgreSQL and build behavior

The running shared PostgreSQL server is **16.13**. PostgreSQL lists **16.16** as the current release within major version 16: https://www.postgresql.org/support/versioning/ . This is an identified minor-version freshness gap; no database upgrade was attempted.

The locally cached PostgreSQL image was created on 16 March 2026. Python and Node base images were created on 13 November 2026; their current remote digests were not compared. The running Chromium reports 156.0.8078.79. An exhaustive OS-package or vulnerability audit was not performed.

- `redeploy.sh` builds with `--no-cache` but does not explicitly pull updated base/database images. Rebuilding layers does not establish base image freshness.
- Backend requirements pin FastAPI 0.115.6 and Uvicorn 0.32.1, while most other backend requirements are open lower bounds. There is no Python dependency lock. Fresh builds at different times can select different versions.
- Public Python requirements are entirely unpinned. Separate fresh builds can resolve different dependency graphs.
- `npm ci` installs the existing frontend lock rather than updating to newer registry versions. That behavior is desirable for reproducing tested builds.
- SIT startup checks that selected packages import; it does not synchronize package versions or run npm ci.
- OS package installation runs apt update/install for selected packages, not a general update of every inherited package.
- Starting an existing container does not reinstall its dependencies or update its image.
- `npm@latest` and unpinned pip upgrades float build tools independently of the application lockfile.

## Recommended direction

Resolve and test current compatible dependency versions deliberately, lock the complete Python and frontend dependency sets, and use the same built application image digests in SIT and production. Update images/dependencies before SIT testing, then promote the tested artifacts. Do not resolve a fresh dependency set independently in production or upgrade libraries every time a container starts: that would reintroduce the version drift this audit found. Update PostgreSQL within its current major line as a separate operational change. Make the public ECharts static file derive from the locked package version.

Primary references: https://docs.podman.io/en/latest/markdown/podman-build.1.html , https://docs.npmjs.com/cli/npm-ci/ , https://pip.pypa.io/en/stable/user_guide/ . Package release checks used https://pypi.org/pypi/{package}/json and the configured npm registry via npm outdated.

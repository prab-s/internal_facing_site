# Dependency upgrade completed — 18 November 2026

## Deployed result

Production deployment completed successfully at 13:44:38 Pacific/Auckland, without the previous pasta/AppArmor cleanup warning. PostgreSQL is now 16.16. Both application containers are healthy; the internal API and public site return HTTP 200. The original production images remain tagged `before-dependency-upgrade-20261118` for rollback.

SIT and production use identical application image IDs:

- Internal: `311207cb3fe7641c62f0749ded9c30f421c4732641f326db6f45ccf2193d2db4`
- Public: `ac8ca66e0f372c5c81d6d253b7caa7a22346c2dfd0cc511b8ed41f9d8761b67f`

The default SIT launcher was also tested using production image IDs rather than candidate tags. SIT remains running on ports 8001/8002/8005, using its separate database. The production database backup was verified as a valid ZIP containing a 6,796,366-byte SQL dump: `data/backups/fan_graphs_db_data_backup_20261118_133855.zip`.

## Versions and reproducibility

| Component | Upgraded version |
|---|---|
| Python | 3.14.10 |
| Node LTS | 26.13.1 |
| npm | 12.2.2 |
| pip | 26.3 |
| PostgreSQL | 16.16 |
| FastAPI | 0.163.2 |
| Uvicorn | 0.54.0 |
| SQLAlchemy | 2.1.9 |
| Pydantic | 2.14.3 |
| Pillow | 13.0.0 |
| pypdf | 7.1.0 |
| reportlab | 5.1.0 |
| SvelteKit | 3.3.1 |
| Svelte | 5.57.3 |
| Vite | 8.3.8 |
| ECharts, internal and public | 6.1.0 |

Other declared frontend packages were refreshed to their current compatible releases. TypeScript is 6.0.3, satisfying SvelteKit's version-6 peer requirement; the version-7 major is outside that requirement. npm's required esbuild install script is explicitly approved for the locked version.

Python dependency graphs now have complete hash-verified locks in `backend/requirements.lock` and `customer_facing/requirements.lock`. The public graph is constrained to matching backend versions for shared Python dependencies. `requirements-dev.lock` gives local tests the same versions, plus pytest. The prepared `.venv` uses Python 3.14.10. Running container lockfiles were checked against workspace SHA-256 values and match.

Both images use refreshed Python 3.14 / Node 26 base images and apply available Debian package upgrades during builds. Normal redeployment refreshes base images and pulls the configured PostgreSQL image before stopping services. A new `DEPLOY_USE_PREBUILT_IMAGES=1` mode promotes tested images without resolving or rebuilding them independently in production; this mode was used for the completed deployment.

The public ECharts file is now copied from the locked npm package during graph bundling, including a graph-builder stage in the public image. It no longer depends on a separately maintained static library version. SvelteKit 3 migration moves configuration into the Vite plugin, replaces `$lib` aliases with package subpath imports, updates navigation options, and adapts layout route state using `$app/state` through a reactive store bridge.

## Verification

- 95 Python tests and two subtests pass, including image/PDF, import, deployment and SIT-launcher regressions.
- 22 frontend/editor/graph tests pass.
- Production frontend and both container image builds succeed.
- Chromium browser smoke test against the compiled SvelteKit 3 application: delayed series hydration, preservation of selected series, saving fractional graph pressure with its series ID, and active navigation after client-side navigation all pass. API requests were intercepted with fixtures in this test, so it did not modify catalogue data.
- Real SIT authentication and authenticated product/series/type/template endpoints return HTTP 200.
- Upgraded stack renders an AX5 PDF correctly using production product data and temporary output only. ECharts 6 renders a PNG through the actual server renderer.
- Production product 16 and AX5 product 275 public API reads and PDF downloads return HTTP 200.
- `pip check` passes in both deployed application containers.
- No pasta AppArmor denial appeared during the deployment check window.

## Remaining upstream finding

`npm audit` still reports seven high entries cascading from one `picomatch` ReDoS advisory (GHSA-fc5q-39xc-vjpf). The latest published picomatch version checked, 4.0.7, is within the advisory's affected range. npm suggests older framework/toolchain combinations rather than a fixed picomatch release. No forced downgrade or unverified patch was applied. The affected dependency chain belongs to the Vite/SvelteKit build tools; the application is deployed as a static frontend served by FastAPI, not a public Vite dev server. This is a remaining advisory, not a claim that the dependency tree is vulnerability-free.

The earlier direct SvelteKit advisories prompted migration to version 3.3.1, rather than retaining version 2. Follow up when a patched picomatch is published and rerun the audit and builds.

## Future updates

Containers start from tested artifacts rather than independently self-upgrading. Refresh dependency locks and base images as an upgrade, test candidate images in SIT, then promote the same images to production. `./run_sit.sh` defaults to exact production images; `SIT_RUNTIME=host ./run_sit.sh` is an explicit live-source development alternative and does not promise runtime parity. See `INSTRUCTIONS.md` for commands.

## SIT foreground launcher follow-up

The installed podman-compose provider unconditionally calls `podman start -a` in attached mode, including on already-running containers. That caused the reported missing `crun/exec.fifo` error when starting SIT that had previously been left detached. The local launcher now performs detached `up`, follows logs in a separate session, and stops SIT on Ctrl+C. Five launcher regressions pass. Two real foreground launch/shutdown cycles passed, including startup with existing containers, HTTP checks, and verification that production start times did not change. Normal shutdown no longer prints a log-follower KeyboardInterrupt traceback.

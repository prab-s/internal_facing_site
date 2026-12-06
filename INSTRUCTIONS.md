# Fan Graphs

Fan Graphs is an internal catalogue management application with a separate public, customer-facing catalogue site.

## Services

- `postgres`: PostgreSQL database on host port `5432`
- `app`: internal FastAPI application on host port `8000`
- `customer_facing`: public catalogue site on host port `8004`

The public site reads catalogue data from the internal API over the compose network. It does not own a copy of the catalogue database.

## Production deployment

Production configuration is in `.env.deploy`. It must contain real values for the database credentials, session secret, bootstrap administrator credentials, and `CMS_API_TOKEN`.

The production profile is:

```text
COMPOSE_PROFILES=catalogue
```

Deploy from the repository root:

```bash
./redeploy.sh
```

The deployment script pulls the configured PostgreSQL minor release and refreshes base images when building. It prepares the database schema, refreshes the template volume, starts PostgreSQL, waits for the internal API, starts the public catalogue, and checks both health endpoints. Python packages install from hash-verified `requirements.lock` files; frontend packages install from `frontend/package-lock.json`.

To promote local images that have already been built and tested in SIT, tag them as `localhost/fan-graphs:latest` and `localhost/vent-tech-catalogue:latest`, then run `DEPLOY_USE_PREBUILT_IMAGES=1 ./redeploy.sh`. This skips application rebuilding so production receives the exact tested images. A normal deployment still rebuilds with refreshed base images.

The persistent user systemd unit is:

```text
/home/user1/.config/systemd/user/fan-graphs-deploy.service
```

Its `ExecStart` must run `/bin/bash /home/user1/Documents/fan_graphs_website/scripts/start_production.sh`; `ExecStop` must stop the `catalogue` profile. The startup script resolves the latest locally built production tags to immutable image IDs, recreates the application containers, and verifies the loaded IDs. Missing images or mismatched containers fail startup. Restarting the service uses the latest built images; deploy source changes with `./redeploy.sh`, which rebuilds before stopping production and verifies the same immutable IDs after startup. It does not pull application images from a registry because these images are built locally. Check it with:

```bash
systemctl --user status fan-graphs-deploy.service
podman ps -a
podman logs fan-graphs-app
podman logs vent-tech-catalogue
```

## SIT

Use `.env.sit` and `run_sit.sh` for the local/sit environment:

```bash
./run_sit.sh
```

The default SIT launcher builds current local source with the production Containerfiles, using cached layers for unchanged inputs. Both builds must succeed before SIT services are replaced. It resolves the resulting tags to immutable image IDs and verifies that both SIT containers use those IDs after startup. It never changes production images or containers. It uses `.env.sit`, its separate PostgreSQL database, local media under `data/`, and local templates. The internal UI is on port 8001, API on 8002, and public site on 8005. It refuses a SIT database name matching the production database name.

Startup image migration records completion per image in persistent media storage. After the first pass, unchanged originals skip decoding and conversion by default; changed images are processed again, and missing or stale previews are repaired. Completion records are written only after successful processing, so failures remain eligible for retry on the next startup.

Foreground launches start services idempotently in detached mode and then follow logs, avoiding `podman-compose`'s attached-start failure on already-running containers. Ctrl+C stops only SIT services. `./run_sit.sh -d` leaves SIT running in the background.

Saved `SIT_APP_IMAGE` and `SIT_PUBLIC_IMAGE` entries in `.env.sit` are ignored so they cannot silently pin future launches to stale candidates. To test an existing pair of candidate images before promotion, pass both explicitly:

```bash
SIT_APP_IMAGE=localhost/fan-graphs:upgrade-candidate \
SIT_PUBLIC_IMAGE=localhost/vent-tech-catalogue:upgrade-candidate \
./run_sit.sh
```

`SIT_IMAGE_MODE=production ./run_sit.sh` explicitly tests the currently deployed production image IDs; it fails if either production image cannot be resolved. Production images are built locally, so pulling a registry `latest` tag is not a source update. Use the default source mode to test local changes. Startup logs state the mode and selected image IDs.

`SIT_RUNTIME=host ./run_sit.sh` retains the original live-source development mode. It uses local runtimes and therefore does not guarantee container parity. The prepared `.venv` uses Python 3.14.10; the container toolchain uses Node 26.13.1 and npm 12.2.2.

Dependency upgrades are resolved and tested before deployment; containers do not self-upgrade on startup. Re-resolve Python locks with `uv pip compile --python-version 3.14 --upgrade --generate-hashes`, and update the frontend manifest and lockfile together. Test the resulting images in SIT and promote those same images.

## Data and backups

Application media is stored below `data/`. Templates are stored below `templates/` and copied into the production template volume during deployment.

Create a PostgreSQL and media backup with:

```bash
./backup_db_data.sh --deploy
./backup_media_data.sh --deploy
```

Restore with:

```bash
./restore_db_data.sh data/backups/<archive>.zip --deploy
./restore_media_data.sh data/backups/<archive>.zip --deploy
```

Always verify the archive contents and the target environment before restoring. A database restore replaces the public schema.

## Database migrations

Alembic migrations are stored in `alembic/versions/`. The deployment helper runs the configured migrations as part of deployment.

To run migrations directly:

```bash
./migrate_db.sh --deploy
```

## Customer-facing configuration

The customer-facing service uses these compose settings:

- `BACKEND_API_BASE_URL=http://app:8000`
- `PUBLIC_SITE_URL=https://p1.bitrep.nz`
- `CMS_API_TOKEN` for read-only catalogue API access
- `CATALOGUE_CACHE_PATH` for the local rendered catalogue cache

The public site is built from `customer_facing/Containerfile`. Its application code is under `customer_facing/app/`.

## Troubleshooting startup

Check the complete stack first:

```bash
podman ps -a
podman compose -f deploy-compose.yml --profile catalogue ps
```

Then inspect the service that is failing:

```bash
podman inspect fan-graphs-postgres
podman inspect fan-graphs-app
podman inspect vent-tech-catalogue
podman logs --tail 200 vent-tech-catalogue
```

If the public site is missing entirely, check that the systemd unit uses `--profile catalogue` and that port `8004` is not already occupied.

Production catalogue cache refreshes and log requests use `http://customer_facing:8004` on the private compose network. The public browser URL remains `PUBLIC_SITE_URL`; routing management requests through the public proxy can cause HTTP 403 / error 1010.

# Deployment — Ubuntu 24.04 LTS

This is a deployment plan only. No infrastructure has been created and no production deployment has been run.

## Host preparation

Use an EU-based Ubuntu 24.04 host, a dedicated non-root deployment account, supported Node.js LTS compatible with the locked Next.js version, npm, Nginx and PM2. Keep SSH restricted to named administrators/keys. Configure the firewall to allow SSH from approved sources and public TCP 80/443 only; do not expose MongoDB or PM2 ports.

Keep MongoDB on a private address/network and allow inbound access only from the application host. Prefer a private link for Atlas where available. Use TLS when traffic crosses a trust boundary. Store `.env.production` outside the repository with restrictive permissions and back it up encrypted.

## Build and deploy

1. Fetch the reviewed Git revision into a versioned release directory.
2. Place environment configuration outside the release tree and link it for the process manager, or inject secrets through the host's secret manager.
3. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. The project build script uses Next.js's supported Webpack compiler; this avoids the Turbopack worker stall observed on the Windows development host.
4. Start/reload the `ecompee-web` and `ecompee-worker` PM2 apps from `deployment/pm2/ecosystem.config.cjs`.
5. Verify `GET /api/health`, protected `GET /api/internal/ready`, application logs and worker state. Keep the previous release available until checks pass.
6. Roll back by switching the release symlink to the last known-good revision and reloading PM2. Apply database migrations only with a documented, backwards-compatible migration and rollback plan.

`npm run start` serves the built web application. `npm run worker:start` starts the independent worker. Worker schedules remain disabled until explicitly configured.

## Nginx and HTTPS

Use `deployment/nginx/ecompee.conf` as a starting reverse-proxy server block. It includes a proposed per-IP limit for the Auth.js credentials callback; review the threshold for shared networks and verify Nginx returns 429 under excess requests before exposing sign-in publicly. Install an approved TLS certificate (for example, using the operator's Certbot process), redirect HTTP to HTTPS, configure certificate renewal monitoring, and only then enable HSTS. Restrict request body sizes to the agreed upload-link/API design; customer documents should upload directly to private R2 with short-lived signed URLs instead of proxying through Next.js.

## Monitoring

Monitor host CPU, memory, disk, certificate expiry, Nginx/PM2 restart counts, web liveness, protected database readiness, MongoDB health, worker heartbeat, backup completion and R2 operations. Alert without including secrets or document content. Define on-call ownership and response targets before production.

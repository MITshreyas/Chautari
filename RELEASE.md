# Chautari release setup

## Start a private pilot

1. Run `npm ci`, `npm run build`, and `npm test` on Node.js 24 or newer.
2. Provision a machine with a persistent disk. Run the app as an unprivileged service account and keep its database outside the source directory. Restrict access to the data directory and its backups.
3. Configure the service environment from the table below. Supply the admin password through the host's secret settings. Start the service with `npm start`.
4. Put an HTTPS reverse proxy on the same machine and point it to the loopback app port. Keep the application port private. Configure proxy request limits and ensure it overwrites any incoming `X-Forwarded-For` with the real client address before enabling the proxy setting.
5. Verify `/healthz` through the public origin, sign in with the bootstrap account, and check the storefront and dashboards. After first startup, remove the bootstrap password from the service environment and restart.
6. Back up and test restoring the SQLite file before admitting users. For a filesystem copy, stop the service first. Use one app instance per database.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `CHAUTARI_ORIGIN` | Your exact HTTPS origin, without a trailing slash |
| `CHAUTARI_DB` | Absolute path to the SQLite file on persistent storage, in an existing directory |
| `CHAUTARI_ADMIN_EMAIL` | Administrator email for initial setup |
| `CHAUTARI_ADMIN_PASSWORD` | Unique 16–128 character password, needed on initial setup only |
| `HOST` | Defaults to `127.0.0.1` |
| `PORT` | Defaults to `3000` |
| `CHAUTARI_TRUST_PROXY` | Set to `1` only with the configured loopback proxy described above |

Production starts with an empty catalogue and a configured admin account. It rejects demo databases. The public registration form creates member accounts. Members can both buy and sell.

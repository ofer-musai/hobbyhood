# Production deployment

[Setup](SETUP.md) | [Database operations](DATABASE_OPERATIONS.md) | [API](API.md)

## Supported initial topology

Run one ASP.NET Core instance behind one trusted HTTPS reverse proxy, with the built React files on the same public origin. SQLite must be on persistent local storage, not a shared network filesystem. Do not scale replicas against this file. Choose managed PostgreSQL/SQL Server and a coordinated rate limiter before changing that topology.

Publish with a current .NET 10 SDK and build the frontend with Node.js 24 LTS. The runtime host needs a supported current ASP.NET Core 10 runtime. Run the published DLL as a managed service with restart-on-failure, graceful shutdown, a dedicated unprivileged account, and restricted network/filesystem access. `server/Dockerfile` provides a non-root runtime image; build from the repository root. Container deployment still needs the volumes, ingress, secrets, and maintenance steps below.

## Required deployment configuration

Set environment variables in the service manager/platform. Never put SMTP credentials, private certificates, password corpora, databases, or authentication keys in Git or frontend variables.

| Variable | Requirement |
| --- | --- |
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `AllowedHosts` | Actual public hostname(s), separated by `;`, no wildcard |
| `ASPNETCORE_URLS` | Private listener, such as `http://127.0.0.1:5000` outside containers |
| `ConnectionStrings__Community` | Absolute persistent SQLite path |
| `Production__PublicOrigin` | Public HTTPS origin, no path/query/fragment |
| `Production__TrustedProxies__0` | Actual immediate ingress IP; additional explicit entries use `__1`, etc. |
| `Production__DataProtectionKeysPath` | Absolute persistent directory, readable only by the service identity |
| `Production__KeyCertificatePath` | Optional private PFX used to encrypt the key ring, recommended on Linux |
| `Production__KeyCertificatePassword` | Secret-store value for that certificate, when required |
| `Accounts__RequireConfirmedEmail` | `true`; Production rejects `false` |
| `Accounts__PasswordDenylistPath` | Absolute local file containing one SHA256 hex digest per line from a maintained compromised-password corpus |
| `Email__Host`, `Email__Port`, `Email__From` | SMTP provider, normally submission port 587 |
| `Email__UseTls` | `true`; Production rejects plaintext transport |
| `Email__Username`, `Email__Password` | SMTP secrets, when required by the selected provider |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Collector endpoint when exporting metrics/traces |

Production rejects missing required configuration. No provider credentials or public hostname are supplied by this repository. The password corpus is loaded into memory once; provision a suitably sized, validated local corpus and refresh it as part of deployment. Passwords are hashed locally for lookup and never sent to a breach-checking third party.

Data Protection keys persist across restarts with a stable application name. Windows production uses DPAPI when no explicit certificate is supplied. On Linux, configure the certificate or enforce encrypted persistent storage plus restrictive ownership/permissions; plain key files must never be exposed. Back up key-protection material separately and test recovery. Losing keys invalidates sessions and outstanding account tokens.

The proxy must overwrite `X-Forwarded-For`/`X-Forwarded-Proto` rather than append untrusted client values. Forwarding trusts only the configured immediate hop, with a forwarding limit of one. Restrict backend access to that ingress. The API enforces HTTPS/HSTS after processing trusted headers and sets Secure cookies. Do not disable TLS certificate validation for SMTP or telemetry.

## Frontend hosting

Serve `client/dist` over HTTPS. Route `/api` and `/health` to ASP.NET, and return the frontend `index.html` for other application paths. Do not return HTML for an unknown API route. The API does not serve frontend assets.

Configure frontend security headers at the static host:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer` (account action links contain expiring tokens)
- `Content-Security-Policy` with `frame-ancestors 'none'`, `base-uri 'self'`, `object-src 'none'`, and explicit application/map/font/image origins.
- HSTS once HTTPS works correctly.

Mantine uses dynamic styles and maps load workers; test a report-only CSP with the actual map provider before enforcing it. Do not blindly use a policy that breaks styles, workers, maps, fonts, or images. Never cache authenticated API responses. API responses set `Cache-Control: no-store`.

Configure proxy/static-host access logs to omit query strings: account-action URLs contain email addresses and expiring tokens. Do not cache those HTML responses or forward their query strings to analytics.

## Accounts, existing data, and administrators

Identity uses a custom EF-backed store over the existing profile table, preserving account IDs, password hashes, hobbies, and locations. Old hashes are upgraded automatically after successful password verification when the hasher requests it. The migration adds account state; it does not assume old email addresses were verified.

Production uses email verification before login. Existing users request a verification email. Password reset and verification tokens expire after one hour; reset/change/revoke and suspension invalidate sessions. Public registration/recovery response bodies are generic rather than listing existing emails. Delivery failures are logged and surfaced as errors; users can retry through the resend/recovery controls. Delivery is synchronous SMTP, not a durable email job queue; generic bodies alone do not eliminate all timing/enumeration signals.

Development explicitly allows immediate registration/login for local compatibility. To exercise real verification locally, set `Accounts__RequireConfirmedEmail=true` and `Email__DevelopmentOutboxPath` to a private absolute directory outside served assets; no SMTP is needed in Development. The outbox contains sensitive action links. Never enable or publish this outbox in Production.

For production, use a fresh database rather than copying demo accounts. Migrate it before starting the service:

```powershell
# Use your published DLL and configured persistent connection string.
dotnet .\BaseWebApp.Server.dll --database migrate
```

Create and verify a real administrator account, stop the service, and grant its existing email administrator access:

```powershell
dotnet .\BaseWebApp.Server.dll --admin-email operator@your-domain.example
```

This is an operator-only command, not an HTTP registration option. It revokes existing sessions; sign in again. The Profile dialog exposes the report queue, resolution, suspension, and restoration controls only to administrators; the API independently enforces administrator authorization. Protect operator access and nominate a responsible moderator before opening registration.

Profile settings also provide recovery/security controls, personal data export, explicit destructive deletion confirmation, and reporting. Public profile responses omit personal coordinates entirely; profile location text remains public, so enter a neighborhood rather than a home address. Public group-venue coordinates remain visible. Reporting accepts a group ID from its URL or a profile ID.

## Monitoring, limits, and retention

`/health/live` reports process health; `/health/ready` checks database access without exposing diagnostics. Do not use the readiness endpoint as an external database management API.

Structured JSON logs include trace IDs, request method/path (not query/body), response status, duration, account lifecycle events, and moderation actions. Collect them centrally with access controls and a deliberate retention period. Never enable EF sensitive-data logging in production. Authentication cookies, password hashes, tokens, exact personal coordinates, chat messages, and report text must not be logged.

OpenTelemetry instruments HTTP server/client requests and runtime metrics. OTLP export is enabled when the endpoint is supplied; without a collector, no remote metrics/traces are delivered. Configure the collector, credentials, transport, dashboards, and alerts in your hosting platform.

Suggested initial alerts (tune using real traffic):

- External availability failure or readiness failures lasting 2 minutes.
- HTTP 5xx over 1% for 5 minutes, and sustained p95 API latency over 1 second.
- Database write/lock failures, disk free space below 20%, and repeated email delivery failures.
- Missing scheduled backups or failed restore drills.
- Sustained rate-limit rejection, lockouts, and unresolved reports.

The API limits request bodies to 64 KiB, has per-IP/per-user read/write budgets, endpoint-specific authentication/chat limits, and domain resource quotas. A 429 includes `Retry-After`. These limiters are in-process: a restart resets counters, and multiple replicas would have independent budgets. Put broader abuse/DDoS controls at the ingress.

Choose and publish retention rules for chat, reports, logs, exports, and backups. The app does not silently purge messages to meet quotas. Account deletion removes live owned/authored data, while other users' reports can retain text and backups expire on their separate schedule. Review legal/privacy obligations before inviting real users; code alone does not establish compliance.

## Release gates and external launch checklist

CI builds the server and client, runs legacy schema/error checks, migration/backup/restore checks, API/account/privacy/pagination/production regressions, frontend tests/lint/format/style checks, a small mixed-read load smoke, and dependency audits. Dependabot checks NuGet, npm, and Actions weekly.

The load smoke issues 100 mixed reads with concurrency 25 and checks a configurable local p95 budget (default 5 seconds). It is not a capacity promise. Run a staging soak/load test against representative data, the actual proxy, SMTP provider, storage, and telemetry before public launch.

Required external checks:

1. Provision the domain/certificate, ingress allowlist, least-privileged service, durable storage, and key protection.
2. Configure a real SMTP sender, credentials, SPF/DKIM/DMARC as required, and verify delivery/reset flows in staging.
3. Supply the maintained password denylist and run controlled schema migration.
4. Schedule encrypted SQLite-consistent backups, transfer them off-host, configure retention/alerts, and rehearse restoration on a separate machine (including key recovery). See [database operations](DATABASE_OPERATIONS.md).
5. Configure collectors/dashboards/alerts, moderation ownership, and data-retention notices.
6. Run production HTTPS/cookie/session-restart, CSP/map, backup restore, and representative load tests against the actual deployment.

These infrastructure actions cannot be certified by local repository tests and must be completed before opening public access.

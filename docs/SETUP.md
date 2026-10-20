# Setup and Operations

[Overview](../README.md) | [User guide](USER_GUIDE.md) | [Architecture](ARCHITECTURE.md) | [API reference](API.md)

## Prerequisites

- .NET 10 SDK, not only the runtime. [global.json](../global.json) selects the latest installed stable .NET 10 SDK feature band.
- Node.js 24 LTS and npm.
- Network access for OpenStreetMap tiles, Unsplash images, and Google Fonts.

Run commands from the repository root.

## Development

```sh
# API terminal
dotnet restore server/BaseWebApp.Server.csproj
dotnet run --project server

# Client terminal
npm ci --prefix client
npm --prefix client run dev
```

The [launch profile](../server/Properties/launchSettings.json) selects Development and API port 5000. Swagger is at `http://localhost:5000/swagger`. Open Vite's printed URL, normally `http://localhost:5173`. The [Vite proxy](../client/vite.config.ts) sends `/api` to `http://localhost:5000`; update it if you change the API port.

Keep the hostname consistent: `localhost` and `127.0.0.1` use separate cookies. Tabs in one browser profile share authentication. Use a private window or different browser profile for another account.

### Windows

If script execution restrictions block npm, use `npm.cmd`. If the system .NET installation has only runtimes, install the .NET 10 SDK in the per-user location and select it:

```powershell
$env:DOTNET_ROOT = "$env:LOCALAPPDATA\Microsoft\dotnet"
$env:PATH = "$env:DOTNET_ROOT;$env:PATH"
dotnet --list-sdks
dotnet --version
npm.cmd --prefix client run dev
```

Run `dotnet --version` from the repository root and confirm it reports `10.0.x`. A runtime-only installation or an SDK from another major version does not satisfy the SDK requirement.

Confirm `node --version` reports `v24.x`. If using a side-by-side Node installation, prepend its directory to `PATH` in the same terminal as npm; the application does not modify your system-wide PATH.

## Configuration

| Setting                       | Default                       | Purpose                                                   |
| ----------------------------- | ----------------------------- | --------------------------------------------------------- |
| `ConnectionStrings:Community` | `Data Source=community.db`    | Accounts, groups, memberships, meetings, RSVPs, and chat. |
| `ASPNETCORE_ENVIRONMENT`      | Development in launch profile | Sample seeding, demo login, and Swagger.                  |

Use double underscores in environment variables, for example:

```powershell
$env:ConnectionStrings__Community = 'Data Source=C:\hobbyhood-data\community.db'
dotnet run --project server
```

Create the destination directory first. Relative database paths resolve against the server process working directory. The documented project launch uses `server/community.db`.

## Initialization and Upgrade

[GroupSchema](../server/Data/GroupSchema.cs) handles fresh databases and versioned SQLite upgrades. It is not EF migration history. Development applies migrations automatically; Production validates the schema and refuses startup until an operator has run the controlled migration command. See [database operations](DATABASE_OPERATIONS.md).

1. Create a fresh schema when needed.
2. Detect the old `Connections` or `Meetups` tables.
3. Before modifying them, use SQLite's backup API to write `<database path>.before-groups-<UTC timestamp>.bak`. Startup fails if backup creation fails.
4. In one transaction, create group tables/indexes and remove the two old tables.
5. Keep all existing profile fields, including passwords, hobbies, email, and coordinates. Add Identity state and moderation storage through versioned migrations. Existing account emails are not assumed verified.

Repeated startup at the current version is idempotent. Schema changes on an existing on-disk database require a consistent backup. In-memory databases have no disk backup. The old item database is unused and not automatically deleted.

Development [seeding](../server/Data/GroupSeed.cs) adds missing sample profiles by email without resetting existing passwords. If there are no groups, it creates six sample groups, owner memberships, candidate times, and welcome messages. Production performs schema initialization but no sample seeding. Sample groups are fictional; do not treat their venues or meeting times as actual events.

### Backup and Rollback

The automatic backup is a complete snapshot of the community database immediately before the group upgrade. It contains private account data. Backups are ignored by Git, but filesystem access controls and retention are still your responsibility.

Before a manual restore, stop every API process and preserve the current database, including any SQLite sidecar files. Restore with SQLite-aware tooling or a complete stopped-database copy. To return to the old behavior, restore the pre-upgrade backup and deploy the matching old application version together. Starting the new application against that backup upgrades it again. Restoring the snapshot discards changes made after it was taken.

Do not delete a database to apply schema changes. Avoid copying only the main file while writes/WAL are active.

## Verification

```sh
dotnet build server/BaseWebApp.Server.csproj
dotnet build tests/PaginationFixtures/PaginationFixtures.csproj
node --test server/tests/*.test.mjs
dotnet run --project tests/GroupSchemaChecks
dotnet run --project tests/DatabaseOperationsChecks
npm --prefix client run build
npm --prefix client run lint
```

Build the Debug server before the Node tests; they use `server/bin/Debug/net10.0/BaseWebApp.Server.dll` by default. The API suite starts a server on a free port with temporary data and covers Development Swagger generation, discovery, owned-group exclusion, My Groups retention, visibility to other users, approval, private access, proposals, revisions, overlap, RSVP idempotence, chat pagination/deletion, leave/delete cleanup, and accounts.

The schema executable uses isolated databases and existing .NET dependencies. It also checks duplicate-email races, propagation of unrelated database failures, and real EF meeting-concurrency failures with HTTP 409 responses. An optional read-only verification mode compares an upgraded database with its latest automatic backup:

```sh
dotnet run --project tests/GroupSchemaChecks -- server/community.db
```

Use that mode immediately after upgrade: later intentional profile changes or new accounts mean profiles no longer exactly match the snapshot. Builds can require stopping the API if Windows locks the server output files.

There is no repository browser-test command. After UI changes, check:

- Profile hobbies are checked by default; adding/removing several hobbies updates the list, count, and map together. Select all, Clear, and My hobbies work, and Escape/outside clicks close the dropdown.
- Owned groups appear in My Groups but not Discover; radius/search/sort apply to discovery, while My Groups retains owned/joined/pending groups.
- Hobby icons and the saved-location pin render. Group previews start hidden, open only from list hover/link focus, switch between items, and close on leave/blur. Photos load and previews fit inside desktop/mobile maps.
- Group details show meetings, members, and the chat panel together. The owner appears first once with an Owner tag; the sidebar contains chat above the venue map.
- Create a group, request/approve membership using separate browser profiles, chat as an approved member, propose/confirm/RSVP to a meeting, leave, and delete the test group. Pending/nonmembers must not see private roster/chat or perform member actions.
- Check desktop/mobile overflow, stacked layouts, image loading, and dialog focus/fit.

## Deployment

1. Follow [the production runbook](PRODUCTION.md), choose a hostname/SMTP provider, provision persistent storage and key protection, and configure required settings.
2. Run the controlled database migration while application instances are stopped; Production startup only validates schema.
3. Build the frontend and publish the server separately.
4. Serve frontend assets and `/api` on the same HTTPS origin; the API does not serve `client/dist` itself.
5. Return the frontend `index.html` for page paths, but never for `/api` or `/health`.
6. Set only the actual ingress IP as a trusted proxy. The ingress must overwrite client-supplied forwarded headers, and direct backend access must be restricted.
7. Use Production and a fresh production database, never public demo credentials.
8. Persist SQLite data and ASP.NET data-protection keys; restrict permissions and schedule encrypted off-host backups with restore drills.
9. Configure monitoring/alerts and nominate administrators before enabling public registration.

```sh
npm --prefix client run build
dotnet publish server/BaseWebApp.Server.csproj -c Release
```

Vite dev/preview servers are not production hosting. The application requires an explicit trusted-proxy allowlist and enforces HTTPS/HSTS in Production.

The default server publish is framework-dependent: install a supported, current ASP.NET Core 10 runtime on the host. Rebuild and redeploy the schema-check executable with the same .NET 10 toolchain; .NET 8 runtime installations cannot run these builds. The runtime upgrade does not require deleting or recreating the database.

## Troubleshooting

| Symptom                   | Check                                                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API unavailable           | Start the API and verify the Vite proxy port.                                                                                                                                        |
| No nearby groups          | Check profile coordinates, select matching hobbies or Select all, widen radius, or create a group. Clear selects no hobbies and shows no groups; owned groups are only in My Groups. |
| Group preview not visible | Hover its list item or focus a link in it; marker hover alone does not open a preview.                                                                                               |
| Cannot chat/propose       | The group owner must approve the join request first.                                                                                                                                 |
| Missing demo login        | Both the UI and server must be Development. Existing passwords are not reset.                                                                                                        |
| Map/images/fonts missing  | Check network access, content blockers, and providers.                                                                                                                               |
| Geolocation unavailable   | Grant permission or enter coordinates; remote deployments need HTTPS.                                                                                                                |
| Upgrade fails             | Check writable database/backup directory, available space, and API logs. Do not remove the backup requirement.                                                                       |

Discovery filters/sorts/pages in SQL, and list/roster/meeting responses are bounded with continuation headers. The client loads successive pages without silently hiding results. Chat is cursor-paginated and polled. SQLite, in-process rate limiting, and polling remain single-instance design choices and need reassessment before large-scale deployment.

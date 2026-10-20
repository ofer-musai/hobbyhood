# hobbyhood

A neighborhood hobby-group app. Find a local group, request to join, and make time for shared interests.

## Features

- ASP.NET Core Identity account controls, password login, email verification/recovery, revocable HTTP-only sessions, editable profiles, and geographic discovery.
- Discover nearby groups in a compact list beside a map; groups you own stay in My groups, not Discover.
- Multi-select hobby filtering defaults to your profile hobbies, with select-all, clear, and profile-reset actions; a distance slider covers 1-100 km.
- Hobby-icon map markers and a saved-location pin; hovering or keyboard-focusing a list item opens one photo preview with group and meeting details.
- Create groups with a public meeting venue and 1-8 candidate meeting times.
- Owner-approved membership, pending requests, member removal, and group administration.
- Member meeting proposals, owner confirmation, RSVPs, meeting history, and Google Calendar links.
- Group details show meetings and members together, with private chat in a right-hand panel that stacks below on smaller screens.
- The owner appears first in Members with an Owner tag; all approved members share persistent chat with older-message pagination and author/owner deletion.
- Responsive React 19/TypeScript interface, Lucide icons, and Leaflet/OpenStreetMap venue maps.
- ASP.NET Core 10, business services, repository persistence, EF Core 10, and SQLite.

## Run

Requires .NET 10 SDK and Node.js 24 LTS. SDK selection is restricted to stable .NET 10 SDKs by `global.json`.

```sh
# Terminal 1, repository root
dotnet run --project server
# API: http://localhost:5000
# Development Swagger: http://localhost:5000/swagger

# Terminal 2, repository root
npm ci --prefix client
npm --prefix client run dev
# App: http://localhost:5173
```

Use `npm.cmd` on Windows when PowerShell blocks npm scripts. Use the URL Vite prints if port 5173 is occupied.

## Development Community

Development startup adds missing sample accounts without changing existing passwords. All three usable demo accounts use password `Hobbyhood123!`:

| Account     | Email                 |
| ----------- | --------------------- |
| Alex Morgan | `alex@hobbyhood.demo` |
| Sara Green  | `sara@hobbyhood.demo` |
| Tom Baker   | `tom@hobbyhood.demo`  |

**Explore the demo** signs in as Alex. A development database with no groups receives six fictional local groups covering hiking, photography, coffee, cycling, board games, and yoga. Alex owns the hiking and coffee groups; Sara is an approved hiking member and Tom has a pending hiking request. Ordinary browser tabs share a session; use a private window for another account.

## Database Upgrade

Data lives in `server/community.db` by default, configurable with `ConnectionStrings__Community`. Startup automatically upgrades the old app: it first creates a SQLite-consistent `community.db.before-groups-<UTC timestamp>.bak`, preserves profiles/passwords, creates group storage, and removes the old `Connections` and `Meetups` tables transactionally. These backups contain account data and must remain private.

See [setup and rollback](docs/SETUP.md) before operational changes. Database backups and SQLite sidecars are excluded from Git.

## Verify

```sh
dotnet build server/BaseWebApp.Server.csproj
node --test server/tests/groups.test.mjs
dotnet run --project tests/GroupSchemaChecks
npm --prefix client run build
npm --prefix client run lint
```

API tests use isolated servers and disposable SQLite databases. Run all API, account, production, pagination, and load-smoke checks with `node --test server/tests/*.test.mjs` after also building `tests/PaginationFixtures`. Run `dotnet run --project tests/DatabaseOperationsChecks` for backup/restore and migration checks. Schema checks test legacy backups, unchanged original profile fields, repeat startup, cascade deletion, and concurrency responses.

## Documentation

- [Setup and operations](docs/SETUP.md)
- [User guide](docs/USER_GUIDE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Client development](client/README.md)
- [Required server and client code style](docs/CODE_STYLE.md)
- [Production deployment and launch checklist](docs/PRODUCTION.md)
- [Database migration, backup, and restore](docs/DATABASE_OPERATIONS.md)

Production startup requires explicit HTTPS/proxy, persistent-storage, SMTP, and password-denylist settings; incomplete configuration is rejected. Production does not automatically migrate the database. See the production runbook before publishing. Personal coordinates are excluded from public profiles; meeting-venue coordinates remain visible. Profile settings include account security, data export/deletion, reports, and an administrator moderation queue. Chat uses polling, not WebSockets. Push notifications and calendar synchronization are not implemented.

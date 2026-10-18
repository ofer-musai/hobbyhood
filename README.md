# hobbyhood

A neighborhood community app for meeting nearby people with shared hobbies.

- React 19, TypeScript, Vite, Lucide icons, and an interactive Leaflet/OpenStreetMap map.
- ASP.NET Core 8, Entity Framework Core, and SQLite.
- Registration, password login, HTTP-only session cookies, editable profiles, and browser geolocation.
- Nearby matching based on shared hobbies and geographic distance, with search, hobby filters, and sorting.
- Persistent connection requests, acceptance, cancellation, and removal.
- Activity invitations with shared hobbies, a place, date/time, duration, and notes. Recipients can accept, decline, or suggest a different time.
- Upcoming activities, invitation history, confirmed-plan conflict checks, and Google Calendar links.
- Desktop list/map layout and mobile list/map views.

## Run

Prerequisites: .NET 8 SDK and Node.js 20+.

```sh
# Terminal 1, from the repository root
dotnet run --project server
# API: http://localhost:5000, Swagger: http://localhost:5000/swagger

# Terminal 2, from the repository root
npm install --prefix client
npm --prefix client run dev
# App: http://localhost:5173
```

On Windows with PowerShell script execution disabled, use `npm.cmd` instead of `npm`.

## Demo Community

In Development, the first startup seeds 12 fictional profiles around Tel Aviv, Jaffa, Ramat Gan, Givatayim, and Herzliya, with varied hobbies, biographies, and approximate map locations. Select **Explore the demo** on the login screen, or sign in with:

- Email: `alex@hobbyhood.demo`
- Password: `Hobbyhood123!`

The demo profile has 10 matches within the default 10 km radius. Increase the radius to 25 km to include Herzliya. Create another account in the Tel Aviv area with hobbies such as Hiking, Photography, or Coffee to see matches immediately. Accounts in other cities will see results when matching people register nearby.

The community is persisted in `server/community.db`, created automatically. The starter's `server/app.db`, item APIs, and original page source files are preserved. Configure a different community database with `ConnectionStrings:Community` or the `ConnectionStrings__Community` environment variable. Existing databases are not reset or reseeded at startup.

## Plan an Activity

Open **My connections** and select **Plan activity** on an accepted connection. Choose a shared hobby, date/time, duration, and meeting place, then send the invitation. Under **Your plans**, the other person can open **Invitations** to accept, decline, or suggest another time. Counterproposals must be accepted by the other person before they become confirmed.

Confirmed activities appear in **Upcoming**, with a Google Calendar link and cancellation controls. Cancelled, declined, and past activities appear in **History**. Only the two participants can view or respond to a plan. Removing a connection cancels its open activities. Plans refresh every 30 seconds, when returning to the browser tab, and with the refresh button.

Times are entered and displayed in each person's browser time zone (shown in the planner) and stored as UTC. Activities must start in the future within the next year, last 15 minutes to 8 hours, and use a shared hobby. The API prevents overlapping confirmed activities for either person and rejects outdated responses when a proposal changes. The meetup table is added automatically to existing community databases without resetting profiles or connections.

## Verification

```sh
dotnet build server/BaseWebApp.Server.csproj
node --test server/tests/community.test.mjs
npm --prefix client run build
npm --prefix client run lint
```

The API tests launch an isolated server on a free port with temporary SQLite databases and remove them afterward. They cover unauthorized access, cross-site request protection, demo seeding, discovery filters, privacy, input validation, registration, connection acceptance, logout, profile persistence, activity proposals/counterproposals, participant-only access, stale responses, UTC timestamps, scheduling conflicts, and cancellation. Build the Debug server before running them.

## API

Community endpoints are under `/api/community`:

- `GET /hobbies`, `POST /register`, `POST /login`, and development-only `POST /demo`.
- Authenticated `GET /me`, `PUT /me`, and `POST /logout`.
- Authenticated `GET /people?search=&hobby=&radius=10&sort=recommended` (`sort=distance` for nearest first; radius is 1-100 km).
- Authenticated `GET /connections`, `POST /connections/{personId}` (request or accept), and `DELETE /connections/{personId}`.
- Authenticated `GET /meetups`, `POST /meetups`, `PUT /meetups/{id}` (counterproposal), and `POST /meetups/{id}/respond` (`accept`, `decline`, or `cancel`).

Activity proposals contain `partnerId`, `hobby`, `place`, `notes`, `startsAt` (an ISO 8601 timestamp with an offset), and `durationMinutes`. Responses and counterproposals must include the current `revision`. Returned times use `startsAtUtc`. Calendar links open Google Calendar with a prefilled event; they do not create or synchronize events automatically, and cancelling in hobbyhood does not remove externally saved calendar events.

Mutation requests require `X-Community-Request: 1`. The frontend uses the Vite same-origin proxy and session cookies. Other members' emails and password hashes are never returned by discovery or connection APIs. Other members' coordinates are rounded to approximately 100 m; distances are calculated from their saved locations.

## Deployment Notes

Demo seeding and one-click demo login are disabled outside Development. Use a fresh production database, not the development database containing the public demo credentials. Deploy behind HTTPS with the frontend and `/api` served from the same origin, configure proxy routing, and persist the database and ASP.NET data-protection keys. The Vite server is for development only.

Map tiles, portraits, and fonts require an internet connection. OpenStreetMap tiles need no API key for this local demo; choose a production tile provider and follow its usage policy before scaling. Photos come from Unsplash and fonts from Google Fonts. Email verification, password reset, messaging, and account moderation are not included in this initial version.

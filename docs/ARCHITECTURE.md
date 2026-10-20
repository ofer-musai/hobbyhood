# Architecture

[Overview](../README.md) | [Setup](SETUP.md) | [User guide](USER_GUIDE.md) | [API reference](API.md)

## System

```mermaid
flowchart LR
    Browser[React application] -->|same-origin API| Proxy[Vite or production proxy]
    Proxy --> Controllers[HTTP controllers]
    Controllers --> Services[Business services]
    Services --> Repositories[Repository interfaces]
    Repositories --> EF[EF Core / SQLite]
    EF --> Database[(Community database)]
    Browser --> Assets[OpenStreetMap / Unsplash / Google Fonts]
```

Controllers bind HTTP requests, apply authorization/model validation, and handle cookies/status codes. Services own permissions, domain transitions, projections, and transaction boundaries through repository interfaces. Repositories own EF queries, tracked mutations, persistence, and database transactions. Startup schema/seeding stays in Data.

## Server Modules

| Module                                                            | Responsibility                                                                                     |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [Program](../server/Program.cs)                                   | Composition root and middleware order; startup schema initialization and Development seeding.      |
| [Service registration](../server/InfrastructureServices/ServiceCollectionExtensions.cs) | DI, JSON enum names, cookies, rate limits.                                           |
| [Request header check](../server/InfrastructureServices/CommunityRequestHeaderMiddleware.cs) | `X-Community-Request` protection for mutations.                                 |
| [Account controller](../server/Controllers/AccountController.cs)  | Authentication, own profile, catalog, personal data export, and account deletion.                    |
| [Moderation controller](../server/Controllers/ModerationController.cs) | Community reports and administrator report resolution and account suspension.                  |
| [Groups controller](../server/Controllers/GroupsController.cs)    | Group, membership, meetup, RSVP, and chat HTTP endpoints.                                          |
| [Exception filter](../server/Filters/CommunityExceptionFilter.cs) | Domain errors to HTTP 400/401/403/404/409.                                                         |
| [Profile service](../server/Services/ProfileService.cs)           | Authentication, profile validation, safe account export, and password-confirmed deletion.           |
| [Moderation service](../server/Services/ModerationService.cs)     | Report validation and daily limits, report resolution, suspension and session revocation.           |
| [Profile mapping](../server/Services/ProfileMapping.cs)           | Public and own profile projections.                                                                |
| [Group access](../server/Services/GroupAccess.cs)                 | Shared group/member/owner permission checks.                                                       |
| [Group service](../server/Services/GroupService.cs)               | Search, creation, owner administration, membership approvals.                                      |
| [Meetup service](../server/Services/GroupMeetupService.cs)        | Proposals, owner confirmation, overlap, revisions, RSVP.                                           |
| [Meetup times](../server/Services/MeetupTimes.cs)                 | Candidate time validation and entity creation.                                                     |
| [Chat service](../server/Services/GroupChatService.cs)            | Membership access, validation, pagination, deletion permissions.                                   |
| [Profile repository](../server/Repositories/ProfileRepository.cs) | Account persistence behind [its interface](../server/Repositories/IProfileRepository.cs).          |
| [Moderation repository](../server/Repositories/ModerationRepository.cs) | Report and moderation subject persistence behind [its interface](../server/Repositories/IModerationRepository.cs). |
| [Group repository](../server/Repositories/GroupRepository.cs)     | Group persistence/transactions behind [its interface](../server/Repositories/IGroupRepository.cs). |
| [Group contracts](../server/Contracts/GroupContracts.cs)          | Validated requests and explicit responses.                                                         |
| [Context](../server/Data/CommunityDbContext.cs)                   | EF tables, foreign keys, indexes, UTC and status-name conventions, concurrency.                    |
| [Schema initializer](../server/Data/GroupSchema.cs)               | Fresh initialization and backup-protected legacy upgrade.                                          |
| [Seed](../server/Data/GroupSeed.cs)                               | Missing sample accounts and Development-only group seed.                                           |

## Client Modules

| Module                                                                 | Responsibility                                                                                        |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [App](../client/src/app/App.tsx)                                       | Session boundary and authentication page.                                                             |
| [Workspace](../client/src/app/CommunityWorkspace.tsx)                  | Routes, avatar account menu, navigation, and about/create dialogs.                                     |
| [Profile page](../client/src/pages/ProfilePage.tsx)                    | Routed profile editing, account security/privacy, reporting, and administrator moderation.            |
| [Groups page](../client/src/pages/GroupsPage.tsx)                      | Discover and My Groups views.                                                                         |
| [Group page](../client/src/pages/GroupPage.tsx)                        | Public preview, inline meetings/members, and responsive chat/location sidebar.                        |
| [Group list hook](../client/src/hooks/useGroups.ts)                    | Deferred search, debounce, aborts, polling, and profile-default multi-hobby filtering.                |
| [Discovery map](../client/src/components/groups/GroupDiscoveryMap.tsx) | Hobby-icon markers, saved-location pin, list-driven photo preview, and padding-aware map positioning. |
| [Group card](../client/src/components/groups/GroupCard.tsx)            | Compact discovery item with optional hover/focus callbacks and active-marker highlighting.            |
| [Detail hook](../client/src/hooks/useGroupDetail.ts)                   | Detail and approved-member meeting polling.                                                           |
| [Editor](../client/src/components/groups/GroupEditor.tsx)              | Creation/edit form, public venue, initial time options.                                               |
| [Meetups](../client/src/components/groups/GroupMeetups.tsx)            | Proposals, revisions, RSVP, confirmation, history/calendar.                                           |
| [Chat](../client/src/components/groups/GroupChat.tsx)                  | Cursor pagination, polling, composer, scroll preservation.                                            |
| [Members](../client/src/components/groups/GroupMembers.tsx)            | Owner-first roster with Owner tag, pending requests, owner decisions/removal.                         |
| [Hobby icons](../client/src/components/shared/HobbyIcon.tsx)           | Lucide icon for each catalog hobby, reused in covers and map markers.                                 |
| [Venue map](../client/src/components/groups/GroupVenueMap.tsx)         | Lazy-loaded Leaflet meeting-location map.                                                             |
| [API client](../client/src/api/communityApi.ts)                        | Contracts, same-origin fetch, cookie/header/error handling.                                           |
| [Utilities](../client/src/utils/groups.ts)                             | Local/UTC time conversion, formatting, hobby image sources.                                           |
| [Theme](../client/src/app/theme.ts)                                    | Mantine theme: colors, fonts, and component defaults.                                                 |

Routes are `/groups`, `/my-groups`, `/groups/:id`, and `/profile`. Unknown paths redirect to `/groups` after authentication. Signed-out users see authentication while retaining the requested URL. Feature components are under `components/groups`; profiles, shared primitives, and navigation remain separate.

Lists poll every 20 seconds, detail/meetings every 10, chat every 5, and all refresh on window focus. Chat catches up with ascending `afterId` pages and loads older history with `beforeId`. Latest-page refresh also reconciles recent deletions; previously loaded older history may need reload to reflect a remote deletion. There are no WebSockets or unread notifications.

The groups page owns hovered and focused group IDs and passes the active ID to the map. Hover takes priority over keyboard focus; leaving a hovered item restores any focused item's preview. A map-owned Leaflet popup exists only for the active visible group. Hobby marker icons are React portals into Leaflet div icons. Preview size and map-container changes trigger padding-aware, nonanimated positioning.

Group details mount meetings, members, and chat concurrently for approved members. Chat occupies the sidebar on desktop and stacks below on smaller screens; the venue map remains available to signed-in nonmembers. The client projects the owner first exactly once in the roster, leaving the order of other members unchanged.

## Data Model

```mermaid
erDiagram
    PROFILES ||--o{ GROUPS : owns
    GROUPS ||--o{ MEMBERSHIPS : contains
    PROFILES ||--o{ MEMBERSHIPS : requests_or_joins
    GROUPS ||--o{ GROUPMEETUPS : schedules
    PROFILES ||--o{ GROUPMEETUPS : proposes
    GROUPMEETUPS ||--o{ RSVPS : receives
    PROFILES ||--o{ RSVPS : attends
    GROUPS ||--o{ MESSAGES : contains
    PROFILES ||--o{ MESSAGES : writes
```

[Profile](../server/Models/CommunityProfile.cs) retains unique email, password hash, public fields, coordinates, and JSON hobbies. [Group entities](../server/Models/HobbyGroup.cs) comprise:

- `Groups`: owner, name, description, catalog hobby, venue label/coordinates, created UTC.
- `Memberships`: unique group/profile, pending or member, requested UTC. Owner has a member row.
- `GroupMeetups`: group, proposer, UTC start, duration, notes, status, revision.
- `Rsvps`: unique meetup/profile.
- `Messages`: group, author, text, created UTC; indexed by group/ID.

Deleting a group cascades to memberships, meetings, RSVPs, and messages, not profiles. Profile foreign keys restrict deletion. Revision is an EF concurrency token. UTC conversion restores the DateTime kind after SQLite reads.

Versioned SQLite migrations back up an existing database before transactionally evolving the schema, including the legacy Connections/Meetups removal. Original profile fields are preserved; Identity state is added for confirmation, lockout, security stamps, suspension, and administrator access. Reports reference their reporter and optional group/subject. Development migrates automatically; Production only validates. See [database operations](DATABASE_OPERATIONS.md); do not reset the database.

## Rules

### Discovery

Server search excludes groups owned by the viewer, calculates Haversine distance with Earth radius 6,371 km, rounds to one decimal before radius filtering, and matches name/description/hobby/venue case-insensitively. Its optional single-hobby query uses exact catalog names. Recommended order favors a hobby in the viewer's profile, then distance; distance order uses only proximity. Shared hobbies are not required by the API.

Discover's checkbox multi-select is client-side over loaded search pages. Selection initially follows profile hobbies; explicit checkbox changes replace that selection until My hobbies resets it to the profile. Matching any selected hobby includes a group; an empty selection includes none. List, result count, and map consume this same filtered array. Radius defaults to 25 km with a 1-100 km slider. My Groups includes owner/member/pending relationships irrespective of radius or hobby selection. Discovery filtering, distance/text matching, sorting, and pagination run in SQL. Lists, rosters, and meetings accept bounded pages with `X-Has-More`; the client loads successive pages. Discovery summaries do not load complete member/meeting collections.

### Membership

```mermaid
stateDiagram-v2
    [*] --> None
    None --> Pending: Request to join
    Pending --> Member: Owner approves
    Pending --> None: Owner declines / applicant withdraws
    Member --> None: Leaves / owner removes
```

Only owner/member may see roster, chat, or full meeting records and perform member operations. Only owner sees pending request profiles, approves/declines, edits/deletes the group, or removes other members. Owner cannot leave; transfer is not implemented. Departure clears RSVPs and cancels the departing member's proposed meetings, but preserves confirmed meetings and messages.

### Meetings

Creation requires 1-8 distinct future candidate starts. Member suggestions are automatically RSVPed by the proposer. A proposal must start within one year, last 15-480 minutes, and not duplicate an active start/duration in the group. Owner confirms; owner or the author of an unconfirmed proposal can cancel before start. Responses require the reviewed revision.

Only confirmation checks overlapping confirmed intervals in the same group. Adjacent intervals are allowed. There is no cross-group or personal calendar conflict guarantee. Confirm/cancel increases revision. RSVP updates are idempotent and allowed only before start on noncancelled meetings. Group edits update the shared venue for all meeting displays; no historical venue snapshot is stored.

### Chat

Messages are nonblank, trimmed, and at most 2,000 characters. Only approved members can list/send; author or owner can delete. Pages contain up to 50 ascending messages plus `hasMore`. Without a cursor return latest; `beforeId` returns older; `afterId` returns earliest unseen messages. Both cursors together are invalid.

## Security and Operations

- ASP.NET Core Identity uses a custom store over profiles; existing password hashes remain compatible and can be rehashed after verification.
- HTTP-only `hobbyhood.session`, SameSite Strict, fixed seven-day ticket lifetime, Secure in Production; account/security-stamp state is checked on every request.
- Authentication required except catalog/login/register/recovery/verification/Development demo and minimal health endpoints.
- All community mutations require `X-Community-Request: 1`; no CORS policy is enabled.
- Authentication attempts share 20/IP/minute; chat sends allow 60/authenticated user/minute. Authentication precedes rate limiting.
- Per-account login lockout, global read/write limits, request-body bounds, and domain quotas supplement endpoint rate limits.
- Public profiles omit email, credentials, administrator state, and personal coordinates entirely; own profile includes email/exact coordinates.
- Group venues and exact venue coordinates are visible to signed-in nonmembers. Public text fields are not an anonymity guarantee.
- Production validates explicit HTTPS/proxy, SMTP, password-denylist, durable-storage/key configuration; hosting must provide encryption, restricted backups, and operational monitoring.

Email verification, password recovery/change, session revocation, export/deletion, reports, administrator suspension/restoration, health endpoints, JSON logs and optional OTLP telemetry are implemented. SMTP delivery is synchronous and requires a selected provider. Push delivery, ownership transfer, and calendar synchronization remain unimplemented.

## Tests

[API suite](../server/tests/groups.test.mjs) starts an isolated ASP.NET server with temporary SQLite data. [Schema checks](../tests/GroupSchemaChecks/Program.cs) validate legacy backup/profile preservation, idempotence, and foreign-key cascades. See [verification commands](SETUP.md).

# API Reference

[Overview](../README.md) | [Setup](SETUP.md) | [User guide](USER_GUIDE.md) | [Architecture](ARCHITECTURE.md)

## Conventions

Routes below are relative to `/api/community`. JSON is camelCase. Protected routes use the session cookie set by login/registration; no bearer token is issued. All mutations, including login, require:

```http
Content-Type: application/json
X-Community-Request: 1
```

Use a same-origin client/proxy and include cookies. Development Swagger is at `http://localhost:5000/swagger`; its try-it-out UI does not automatically add this header. Authentication routes share 20 attempts/IP/minute. Chat sends have a separate 60 messages/user/minute limit.

Expected domain conflicts return HTTP 409 with a `message` when available. EF optimistic-concurrency failures also return 409 with `{ "message": "This data changed or is no longer available. Refresh and try again." }`; refresh the affected data before deciding whether to retry. Unexpected database failures remain server errors, not duplicate-account or concurrency responses.

## Accounts

| Method | Route       | Access           | Success                    |
| ------ | ----------- | ---------------- | -------------------------- |
| GET    | `/hobbies`  | Public           | 200, string array          |
| POST   | `/register` | Public           | 202 verification pending; 200 profile + cookie only when confirmation disabled |
| POST   | `/login`    | Public           | 200, own profile + cookie  |
| POST   | `/demo`     | Development only | 200, Alex profile + cookie |
| GET    | `/me`       | Signed in        | 200, own profile           |
| PUT    | `/me`       | Signed in        | 200, updated own profile   |
| POST   | `/logout`   | Signed in        | 204                        |

Registration body:

```json
{
    "name": "Jordan Park",
    "email": "jordan@example.test",
    "password": "LocalTestPassword123!",
    "bio": "Coffee and weekend trails.",
    "location": "Florentin, Tel Aviv",
    "latitude": 32.0567,
    "longitude": 34.77,
    "hobbies": ["Hiking", "Coffee"]
}
```

Name and location are nonblank, max 80/120 characters. Email is valid, max 254, normalized to lowercase. New passwords are 12-128 characters and checked against the configured local compromised-password hash corpus. Existing shorter passwords remain usable until changed. Bio max 500. Coordinates are finite and within latitude -90..90, longitude -180..180. Hobbies require 1-8 exact catalog names; duplicates are removed. With email confirmation required, registration returns a generic 202 message for new and existing email addresses, and new accounts cannot sign in until verified. Development explicitly disables confirmation by default and retains the 200 profile + cookie response and duplicate-email 409. Other database write failures are not reported as duplicate emails.

Login accepts `{ "email": "alex@hobbyhood.demo", "password": "Hobbyhood123!" }`; invalid credentials return 401. Demo returns 404 outside Development. Logout clears the cookie. `PUT /me` takes the registration profile fields, not email/password; it cannot change avatar.

Own profile fields: `id`, `name`, `email`, `bio`, `location`, `latitude`, `longitude`, `avatar`, `hobbies`, `isAdministrator`. Public profiles exclude email, administrator state, latitude, and longitude entirely. Password hashes and security stamps are never returned. Blank avatar uses UI initials. Location text is public: use a neighborhood, not a home address.

### Account lifecycle and safety

| Method | Route | Behavior |
| --- | --- | --- |
| POST | `/verification-email` | `{ email }`; generic 202; send verification when eligible |
| POST | `/verify-email` | `{ email, token }`; verify email, consume token, 200 message |
| POST | `/forgot-password` | `{ email }`; generic 202; send recovery when eligible |
| POST | `/reset-password` | `{ email, token, newPassword }`; 200 message, revoke all sessions |
| POST | `/change-password` | Signed in; `{ currentPassword, newPassword }`; revoke all sessions, 200 |
| POST | `/revoke-sessions` | Signed in; revoke all sessions, 204 |
| GET | `/me/export` | Signed in; streamed JSON export of own data, no credentials |
| DELETE | `/me` | Signed in; `{ password }`; delete account and dependent user content, 204 |
| POST | `/reports` | Signed in; `{ groupId, reason }` or `{ profileId, reason }`; max five/day, reason 10-1000 characters |
| GET | `/admin/reports?afterId=0` | Administrator only; next 50 unresolved reports ordered by ID |
| POST | `/admin/reports/{id}/resolve` | Administrator only; 204 |
| POST | `/admin/profiles/{id}/suspend` | Administrator only; `{ suspended }`; revoke affected sessions, 204 |

Email tokens expire after one hour. Successful verification/reset consumes the token through verification state/security-stamp rotation. Login lockout applies after five failed passwords for 15 minutes. Cookies have a fixed seven-day ticket lifetime and are revalidated against account state/security stamp on every request. Production cookies are Secure, HttpOnly, SameSite=Strict. Password recovery and suspension invalidate old sessions; restoring an account requires signing in again.

Deletion also removes owned groups, authored proposals/messages, memberships, votes, and reports submitted by the account. Other users' reports referencing the deleted profile retain their text with a null profile reference. Backups expire independently under the operator's retention policy.

The catalog is Hiking, Photography, Coffee, Cycling, Running, Yoga, Cooking, Music, Art, Board games, Surfing, Reading.

## Group Discovery

| Method | Route          | Access    | Success                         |
| ------ | -------------- | --------- | ------------------------------- |
| GET    | `/groups`      | Signed in | 200, group array                |
| GET    | `/groups/mine` | Signed in | 200, owned/member/pending array |
| GET    | `/groups/{id}` | Signed in | 200, detail                     |
| POST   | `/groups`      | Signed in | 200, `{ "id": 1 }`              |
| PUT    | `/groups/{id}` | Owner     | 200, group ID                   |
| DELETE | `/groups/{id}` | Owner     | 204                             |

`GET /groups?search=coffee&hobby=Coffee&radius=25&sort=recommended`

| Query    | Default     | Meaning                                                         |
| -------- | ----------- | --------------------------------------------------------------- |
| `search` | Empty       | Case-insensitive substring in name, description, hobby, venue.  |
| `hobby`  | Empty       | Exact hobby filter.                                             |
| `radius` | 25          | Inclusive 1-100 km.                                             |
| `sort`   | recommended | `distance` for nearest; otherwise interest match then distance. |

No shared hobby is required. Distances round to one decimal before filtering. Discovery excludes groups owned by the current user. Mine ignores distance and returns owned/approved/pending groups. Discovery, Mine, detail rosters, and meeting lists accept `page` (1-based) and `pageSize` (1-100, default 100). HTTP bodies preserve their prior shapes; `X-Has-More: true` indicates another page. Clients must continue loading pages, not assume a single page is complete. The supplied client follows continuation headers.

Discovery filtering, sorting, and page selection run in SQL. Search text is bounded and sort values validated. Limits are 50 owned groups/account, 100 pending joins/account, 100 active meeting times/group, and 10,000 stored chat messages/group. Hitting a quota returns an explicit domain error; messages are not silently discarded to enforce retention.

The Discover UI's multi-select is separate from the optional API `hobby` parameter: the client requests search/radius/sort results without that parameter, then retains groups matching any checked hobby. Profile hobbies are checked by default; Select all checks the full catalog, Clear produces no matches, and My hobbies restores the profile selection. The same subset drives the list, result count, and map. These are client presentation rules, not additional API query parameters.

Group shape:

```json
{
    "id": 1,
    "name": "Saturday coffee club",
    "description": "A neighborhood coffee table.",
    "hobby": "Coffee",
    "location": "Public cafe, Tel Aviv",
    "latitude": 32.0621,
    "longitude": 34.7712,
    "owner": { "id": 1, "name": "Alex Morgan" },
    "memberCount": 2,
    "membershipStatus": "member",
    "distance": 0.8,
    "timeOptions": [
        {
            "id": 1,
            "startsAtUtc": "2027-01-15T16:00:00Z",
            "durationMinutes": 60,
            "status": "proposed"
        }
    ]
}
```

Abbreviated profile examples represent the full public-profile shape. Membership is `none`, `pending`, `member`, or `owner`. Count includes approved members/owner, not pending requests. `timeOptions` contains up to 8 future, noncancelled starts. Group venue coordinates are exact and public to signed-in users.

Detail returns `{ "group": <group>, "members": [<public profile>], "requests": [<public profile>] }`. Members/owner receive the roster; nonmembers/pending receive `members: []`. Only owner receives pending request profiles; others receive `requests: []`.

The API roster is sorted by name. The client displays the owner first with an Owner tag, once only, and keeps the remaining roster order. Meetings, members, and chat appear together for approved members; layout and map previews do not change API authorization.

### Create and Edit

```json
{
    "name": "Saturday coffee club",
    "description": "A neighborhood coffee table.",
    "hobby": "Coffee",
    "location": "Public cafe, Tel Aviv",
    "latitude": 32.0621,
    "longitude": 34.7712,
    "timeOptions": [
        {
            "startsAt": "2027-01-15T18:00:00+02:00",
            "durationMinutes": 60,
            "notes": "Outside table."
        }
    ]
}
```

Choose timestamps in the future within one year of the request; update examples accordingly. Name/venue required/nonblank, max 100/160. Description max 1,500. Hobby must be a catalog value. Coordinates use profile ranges. Creation requires 1-8 distinct start instants and creates an owner membership plus proposed meeting options, without RSVPing the owner.

Edit uses the same group fields without `timeOptions`; change times through meetup proposal/cancel endpoints. A group has one shared venue; edits affect all meeting displays. Delete cascades memberships, meetings, RSVPs, and messages, not accounts.

## Membership

| Method | Route                                     | Access        | Success     |
| ------ | ----------------------------------------- | ------------- | ----------- |
| POST   | `/groups/{id}/join`                       | Signed in     | 200, status |
| POST   | `/groups/{id}/members/{memberId}/respond` | Owner         | 200, status |
| DELETE | `/groups/{id}/members/{memberId}`         | Self or owner | 204         |

Join creates `pending`; repeated requests are idempotent and do not demote members. Respond body is `{ "action": "approve" }` or `{ "action": "decline" }`. Approve returns `member`; decline removes the pending row and returns `declined`.

Self-delete withdraws/leaves; owner can remove another applicant/member. Owner cannot leave (400); delete the group instead. Departure clears RSVPs and cancels that person's unconfirmed proposals. Existing messages and confirmed meetings remain. Chat, full meetings, and RSVP endpoints return 403 until approved.

## Meetings and RSVPs

All routes in this section require approved membership or ownership.

| Method | Route                                     | Success                                 |
| ------ | ----------------------------------------- | --------------------------------------- |
| GET    | `/groups/{id}/meetups`                    | 200, full meeting array sorted by start |
| POST   | `/groups/{id}/meetups`                    | 200, meeting ID                         |
| POST   | `/groups/{id}/meetups/{meetupId}/respond` | 200, status                             |
| PUT    | `/groups/{id}/meetups/{meetupId}/rsvp`    | 200, status                             |

Proposal body:

```json
{ "startsAt": "2027-01-15T18:00:00+02:00", "durationMinutes": 60, "notes": "Outside table." }
```

Start must be future and within one year; duration 15-480 minutes (default 60); notes max 500. Duplicate active start/duration returns 409. New member proposals auto-RSVP the proposer. Responses include public `proposedBy`, `id`, `startsAtUtc`, `durationMinutes`, `notes`, `status`, `revision`, `goingCount`, and `isGoing`.

Respond with `{ "action": "confirm", "revision": 1 }` or action `cancel`. Only owner confirms a proposed meeting. Owner may cancel any future meeting; other members may cancel only their own proposed meeting. Stale revisions/state return 409. Confirmation checks overlap with other confirmed meetings in this group, not the member's other groups/personal schedule. Each response increments revision. Stored statuses: `proposed`, `confirmed`, `cancelled`.

RSVP body is `{ "going": true }` or false. Updates are idempotent, member-only, before the meeting starts, and unavailable for cancelled meetings. Google Calendar links are generated client-side and do not synchronize external events.

## Group Chat

| Method | Route                               | Access                | Success           |
| ------ | ----------------------------------- | --------------------- | ----------------- |
| GET    | `/groups/{id}/messages`             | Approved member/owner | 200, message page |
| POST   | `/groups/{id}/messages`             | Approved member/owner | 200, message      |
| DELETE | `/groups/{id}/messages/{messageId}` | Author or owner       | 204               |

Send `{ "text": "Hello coffee club!" }`. Text is required, nonblank, trimmed, max 2,000. Send limit is 60/authenticated user/minute. Members can read existing history after approval; departed members lose access.

```json
{
    "messages": [
        {
            "id": 17,
            "author": { "id": 2, "name": "Sara Green" },
            "text": "Hello coffee club!",
            "createdAtUtc": "2027-01-10T10:30:00Z"
        }
    ],
    "hasMore": false
}
```

Pages contain up to 50 ascending IDs. No cursor returns the latest page; `?beforeId=17` returns the preceding page; `?afterId=17` returns the earliest next page. Follow `hasMore` with the first ID for older pages, or last ID for newer pages. Cursors must be nonnegative, and both positive cursors together return 400. Messages are persisted; delivery is HTTP polling, not WebSockets.

## Errors

| Status | Meaning                                                                                                  |
| ------ | -------------------------------------------------------------------------------------------------------- |
| 400    | Invalid model/domain input, invalid action/cursors, owner trying to leave.                               |
| 401    | Missing/expired session or incorrect credentials.                                                        |
| 403    | Missing mutation header, pending/nonmember access, owner-only action, another author's message deletion. |
| 404    | Missing group/record or route, demo outside Development.                                                 |
| 409    | Duplicate email/time, stale revision, invalid meeting state, overlapping group confirmation.             |
| 429    | Authentication or chat send limit exceeded.                                                              |

Domain errors may include `{ "message": "..." }`. ASP.NET model validation returns problem details with `errors`. Some errors have no body; never JSON-parse a 204.

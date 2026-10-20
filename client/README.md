# hobbyhood Client

React 19, TypeScript, Vite, React Router, Lucide, and Leaflet/react-leaflet for group discovery, approval-based membership, group meetings, and private chat.

## Run and Verify

From the repository root, with the API running on `http://localhost:5000`:

```sh
npm ci --prefix client
npm --prefix client run dev
npm --prefix client run build
npm --prefix client run lint
```

Use the URL printed by Vite, normally `http://localhost:5173`. Its proxy forwards `/api` to the backend. Use `npm.cmd` when Windows PowerShell blocks npm. `npm --prefix client run preview` previews built assets but is not production hosting/API routing.

## Structure

- [App](src/app/App.tsx): session boundary; [workspace](src/app/CommunityWorkspace.tsx): routing and global dialogs.
- [Auth page](src/pages/AuthPage.tsx), [group lists](src/pages/GroupsPage.tsx), and [group detail](src/pages/GroupPage.tsx): page composition.
- [Session hook](src/hooks/useSession.ts), [group list hook](src/hooks/useGroups.ts), and [detail hook](src/hooks/useGroupDetail.ts): remote-data lifecycles.
- [API client](src/api/communityApi.ts): typed contracts, cookies, mutation header, errors, catalog/location defaults.
- [Group editor](src/components/groups/GroupEditor.tsx), [card](src/components/groups/GroupCard.tsx), and [cover](src/components/groups/GroupCover.tsx): group creation/discovery.
- [Meetings](src/components/groups/GroupMeetups.tsx), [time fields](src/components/groups/TimeFields.tsx), [chat](src/components/groups/GroupChat.tsx), and [members](src/components/groups/GroupMembers.tsx): private participation and owner administration.
- [Discovery map](src/components/groups/GroupDiscoveryMap.tsx): hobby-icon markers, saved-location pin, responsive bounds, and a single photo preview driven by list hover or keyboard focus. Preview positioning accounts for its dimensions and keeps it inside the map without animated panning.
- [Venue map](src/components/groups/GroupVenueMap.tsx): lazy-loaded public meeting-location map on a group detail page.
- [Profile form](src/components/profile/ProfileForm.tsx) and [profile page](src/pages/ProfilePage.tsx): account editing at `/profile`, reached through the avatar menu or My profile navigation. The avatar menu also provides Log out.
- [Dialog](src/components/shared/Dialog.tsx), [confirmation](src/components/shared/ConfirmDialog.tsx), [avatar](src/components/shared/Avatar.tsx), and [brand](src/components/shared/Brand.tsx): shared primitives.
- [Group utilities](src/utils/groups.ts): hobby images, local/UTC conversion, display formatting.
- [Mantine theme](src/app/theme.ts): colors, fonts, and component defaults for the Mantine UI library.

Routes: `/groups` discovers nearby groups, `/my-groups` lists owned/joined/pending groups, `/groups/:id` opens a group. Unknown paths redirect to `/groups` after authentication. Production must serve the frontend entry for page routes without rewriting API requests.

## Current Behavior

- Discover uses compact list items beside a map; the map stacks above the list on smaller screens. Groups owned by the viewer are excluded by the server; joined groups owned by others remain eligible.
- The checkbox hobby dropdown initially checks the profile's hobbies. Any selected hobby can match. Select all includes every catalog hobby; Clear selects none and shows no groups; My hobbies restores the profile selection. The hook filters the unpaginated API results locally, so list, count, and map always share the same subset. My Groups bypasses hobby and radius filtering.
- The distance slider defaults to 25 km and ranges from 1 to 100 km. Search, distance, and sorting are sent to the API. Profile hobbies determine recommended ordering, independently of the selected filter hobbies.
- List hover or link focus highlights the matching card and hobby marker and opens one photo preview with hobby, distance, description, venue, member count, and next candidate time. Leaving the item closes it unless a list link remains focused. Marker hover alone does not open group details; list links open the group page.
- Group details display meetings and members together. Chat sits in the right-hand panel above the venue map and stacks below the main content on smaller screens. The roster places the owner first with an Owner tag.
- Owner and approved members can use chat, the roster, meeting proposals, and RSVPs. Pending applicants and nonmembers see public group details and candidate times only. Join requests and moderation controls are owner-only.

## Conventions

Keep page composition, data hooks, feature components, transport, and pure utilities separate. Use the API helper for same-origin cookies and `X-Community-Request: 1`. Do not store session credentials in local storage. Server permissions are authoritative; hiding a control is not authorization.

Preserve labeled icons, native dialogs, focus states, public venue visibility, and mobile fit. Local datetime inputs must convert to UTC before submission and reject nonexistent local times. Only confirmed meetings expose calendar links.

Group lists poll every 20 seconds, detail/meetings every 10, chat every 5, plus focus refresh. Chat paginates 50 messages, catches up through `afterId`, and loads older history through `beforeId` without jumping the reading position. Latest-page polling reconciles recent deletions; reload to reconcile remotely deleted older loaded history. There are no WebSockets/unread counters.

## Browser Checks

After build/lint, verify login/registration/profile editing, multi-select profile defaults and selection actions, search/radius/sort, matching list/map results, hobby markers, hover/focus previews and dismissal, group creation with multiple times, owner-first roster, approval, chat, RSVP, owner confirmation, and leave/delete. Use separate browser profiles for two accounts. Check desktop/mobile overflow, loaded images, preview clipping, dialog focus/fit, and pending/nonmember restrictions. The repository has no browser-test script.

See [setup and backend checks](../docs/SETUP.md), [user guide](../docs/USER_GUIDE.md), [architecture](../docs/ARCHITECTURE.md), and [API reference](../docs/API.md).

# User Guide

[Overview](../README.md) | [Setup](SETUP.md) | [Architecture](ARCHITECTURE.md) | [API reference](API.md)

## Accounts

Create an account with your name, email, password of 12-128 characters, area, and 1-8 hobbies. Production sends a verification email before you can sign in; use **Resend verification** if needed. **Forgot password?** sends a recovery link when the account is eligible. Both links expire after one hour. Development allows immediate registration/login by default.

Click your avatar to open the account menu, then choose **View profile** to open your profile page at `/profile`, or **Log out** to end your session. **My profile** in the navigation opens the same page. Save profile changes without leaving the page, or use **Reset changes** to restore your saved details. Area presets, **Use my location**, and manual coordinates are available. Coordinates, not the area name alone, determine group distances.

Development includes these accounts, all with password `Hobbyhood123!`:

| Name        | Email                 |
| ----------- | --------------------- |
| Alex Morgan | `alex@hobbyhood.demo` |
| Sara Green  | `sara@hobbyhood.demo` |
| Tom Baker   | `tom@hobbyhood.demo`  |

Missing sample accounts are added automatically in Development. Existing passwords are preserved. **Explore the demo** signs in as Alex. Other fictional seed profiles have no published usable password. Never use these credentials or the development database in production.

Your email and personal coordinates are visible only to you. Public profile fields include name, biography, hobbies, and area, but no coordinates. Avoid private addresses or contact details in those public text fields.

In Profile, **Security and privacy** lets you change your password, sign out all sessions, download your account data, or permanently delete your account. Password changes/reset and session revocation require signing in again. Deletion requires your password and explicit confirmation; it removes your live profile and owned/authored content, but backups expire under the operator's separate retention schedule.

Use **Report a concern** in Profile to report a group (its numeric ID is in the URL) or profile. Reports are reviewed by administrators; up to five reports can be submitted per day. Administrators have a moderation queue in Profile and can resolve reports or suspend/restore accounts.

## Discover Groups

**Discover** shows nearby groups in a compact list beside a map. The **Hobbies** filter starts with your profile hobbies checked. Select any combination of hobbies; both the list and map show groups matching any selection. **Select all** explores every hobby, **Clear** unchecks everything and shows no groups, and **My hobbies** restores your profile selection. Escape or clicking outside closes the hobby dropdown. Search group names, descriptions, hobbies, or venues, and use the distance slider to set a 1-100 km radius; the default is 25 km. **For your interests** prioritizes groups matching your profile hobbies, then distance. **Nearest first** uses distance alone. A shared hobby is not required to find or join a group.

Groups you own are excluded from Discover's list and map. Find and manage them in **My groups**; other users can still discover them. Groups you have joined that belong to someone else can still appear in Discover.

The map shows a hobby icon at each filtered group's meeting venue and a location pin for your saved location. Hover a group in the list, or focus one of its links with the keyboard, to highlight its marker and reveal a photo preview with its description, venue, distance, member count, and next meeting. Only one group preview is shown; it closes when you leave the item unless a list link remains focused. Hovering a map marker alone does not open it. Open a group using its list links. The map updates with your search and filters and stays visible as you scroll the list. On smaller screens, it appears above the list.

Distances are straight-line distances from your saved profile location to the public meeting venue, not travel routes. The group page includes the venue map, membership count, description, and upcoming candidate times. Meeting venues use exact saved coordinates and are visible to signed-in nonmembers. Use public places, not home addresses.

## Create a Group

1. Select **Create group**.
2. Add a name, hobby, description, and meeting location.
3. Set the venue's latitude and longitude. **Use my location** fills coordinates, not an address.
4. Add 1-8 distinct future candidate times and durations.
5. Select **Create group**.

You become the owner and first approved member. Candidate times are suggestions, not confirmed events. Times must be within the next year and last 15 minutes to 8 hours. Each group has one meeting venue; owner edits apply that venue to all meetings, including displayed history.

Owners can edit the group or delete it. Delete permanently removes memberships, proposals, RSVPs, and chat, but does not delete accounts. Ownership transfer is not implemented, so the owner cannot leave their own group.

## Join and Approve

Select **Request to join** on a group. Until approved, you can view only its public details and candidate times. Member roster, chat, meeting proposals, and RSVPs require approval.

The owner uses **Join requests** above the group's **Members** section to approve or decline pending requests. Meetings and members appear together, with **Group chat** in a panel on the right; on smaller screens the panel stacks below. Approved members can participate immediately. The owner can remove members. Members can **Leave group**, and pending applicants can **Withdraw request**. Leaving/removal clears RSVPs, cancels that member's unconfirmed suggestions, and revokes private access. Existing chat messages and confirmed meetings remain.

The owner always appears first in **Members**, with an **Owner** tag. Owner and approved members all share the same chat history and composer.

**My groups** includes owned, joined, and pending groups, regardless of distance. Use its membership filters and search to find one.

## Meetings

Approved members can select **Suggest a time** in **Meetings** and add an optional note. The proposer is automatically marked going for a new member proposal. Initial group-creation candidate times do not automatically RSVP the owner.

Only the owner can **Confirm meeting**. Members choose **I'm in** or toggle **I'm going** off to update their RSVP on future suggested or confirmed meetings. Owners can cancel future meetings; members may cancel only their own unconfirmed suggestions.

Confirmation prevents overlapping confirmed meetings within that group. It does not check your personal schedule or other groups. Adjacent intervals are allowed. If another action changes a meeting first, refresh/review the latest state before trying again.

**Upcoming** includes future suggestions and confirmed meetings that have not ended. **History** includes cancelled, expired, and completed entries. These labels are calculated by the UI; stored statuses are proposed, confirmed, and cancelled.

### Time Zones and Calendar

Enter and view times in your browser's time zone, shown beside the time controls. The server stores UTC, so members in different zones see the same instant locally. **Google Calendar** opens a prefilled event for confirmed meetings. Saving and later changes in that external calendar are manual; hobbyhood does not synchronize them.

## Group Chat

Approved members use the **Group chat** panel to send messages up to 2,000 characters. Enter sends, Shift+Enter adds a line. **Load earlier messages** retrieves history in pages of 50. Authors may delete their own messages; owners may delete any group message. Deletion requires confirmation.

Chat updates approximately every 5 seconds and on window focus. Group details and meetings update approximately every 10 seconds; group lists every 20 seconds. This is polling, not real-time WebSocket delivery. No push/email notifications or unread counters are provided.

Do not share sensitive data in chat. Removing a member does not erase their prior messages; the owner can remove individual messages as needed.

## Two-Account Walkthrough

1. Open Alex in one browser profile and Tom in a private window. Normal tabs share the same session.
2. As Alex, create a test group with a public venue and candidate time.
3. As Tom, select a matching hobby or **Select all** in Discover, find the group, and request to join. Private chat and the roster remain unavailable until approved.
4. As Alex, open the group from **My groups** and approve Tom under **Join requests**.
5. As Tom, send a chat message, suggest another time, and RSVP.
6. As Alex, confirm the suggestion and check the message.
7. Delete the test group as Alex when finished.

The sample hiking group also starts with Sara approved and Tom pending. Sample meeting times and venues are fictional, not organized events.

## Log Out

Use the sidebar logout icon on desktop, or open your profile and use its logout icon on any screen size.

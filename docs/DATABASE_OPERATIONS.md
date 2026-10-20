# SQLite database operations

The configured `CommunityDbContext` connection string selects the database for
all commands. Run the server executable with **only** one of the following
argument lists, using the same configuration, environment, working directory,
and service identity as production:

```powershell
dotnet .\server\bin\Release\net10.0\BaseWebApp.Server.dll --database migrate
dotnet .\server\bin\Release\net10.0\BaseWebApp.Server.dll --database backup C:\Backups\community-20261020.bak
dotnet .\server\bin\Release\net10.0\BaseWebApp.Server.dll --database restore C:\Backups\community-20261020.bak --confirm-restore
```

These are maintenance commands; they exit without starting the HTTP listener.
Errors fail the command rather than silently switching databases or recreating
an incompatible schema. Backup directories must already exist and be writable.
Use a local filesystem with SQLite-compatible locks, not a network share.

## Versioned schema, not EF migrations

This application uses the EF model to create a fresh schema, and explicit,
transactional SQLite upgrades tracked by `SchemaVersions`. It does **not** use
EF migrations or `__EFMigrationsHistory`. Do not run `dotnet ef database update`
against these databases.

* Version 1 introduces group, membership, group meetup, RSVP, and message tables,
  and removes the legacy `Connections` and `Meetups` tables after backup.
* Version 2 adds `GroupMeetups.TimeZoneId`, defaulting old schedules to `UTC`.
* Version 3 adds account confirmation, security stamps, lockout, suspension and
  administrator fields, plus moderation `Reports` and its relationship indexes.
  Existing accounts are unconfirmed, not administrators, not suspended, and not
  locked out. Each account without a stamp receives a separate
  random 128-bit stamp; existing nonempty stamps and account state are preserved.

`GroupSchema.InitializeAsync` is the controlled migration entry point.
It supports an empty database, the legacy connections/meetups schema, and
unversioned group databases. Existing profiles and their original columns remain
unchanged. As in the original legacy upgrade, `Meetups` and then `Connections`
are removed transactionally after a successful consistent backup. Their original
tables and rows remain available in that backup; legacy relationship and meetup
data is not converted into the new group tables.
An immediate SQLite write transaction serializes schema checks and upgrades.
Version records and schema changes commit together; a failure rolls both back.
Future or inconsistent schema versions are rejected.

Before modifying any pre-existing schema, a consistent online backup is written
beside the database as
`<database>.before-groups-<timestamp>-<unique id>.bak` (legacy) or
`<database>.before-schema-<timestamp>-<unique id>.bak`. Repeat initialization of
a current schema does not alter tables or create another backup. Fresh databases
do not need a safety backup. In-memory databases cannot have on-disk backups.

Production startup should call `GroupSchema.ValidateCurrentAsync`, not the
migration entry point. Validation requires all version records, model tables,
columns, and named indexes; it does not change tables or create missing files.
An operator must stop the server and explicitly migrate before starting a new
release. Validation is a compatibility gate, not a substitute for monitoring
disk integrity, storage capacity, or application-level data consistency.

## Backup

`--database backup` uses SQLite's online backup API, not a filesystem copy, so
committed changes in the WAL are included. It can run while the server is
serving traffic. The destination must be an **absolute, unused filename**; an
existing file is never overwritten. Keep the resulting backup as a standalone
SQLite database; do not copy a live `.db` file without its WAL.

Source and resulting backup undergo `integrity_check`, `foreign_key_check`,
required original profile-column checks, and schema version compatibility
checks. Supported legacy snapshots can be backed up and restored; migrate them
explicitly afterward. These checks reject unrelated/corrupt SQLite files but do
not authenticate a backup's provenance. Restore only trusted backups.

Restrict backup-file and directory permissions to the service/operator account.
Backups contain password hashes, account security state, private locations and
other personal data. Encrypt off-host backups and apply a retention policy.
Automatic safety backups are retained; operators are responsible for their
secure retention, disk capacity, and deletion.

## Restore (offline only)

**Stop every server instance and all other database users before restoring.**
There is no safe hot-restore workflow. `--confirm-restore` is mandatory because
restore replaces all current content with the selected snapshot, including
accounts, privileges and moderation state. Restored security stamps are then
replaced with fresh values for every profile, invalidating pre-restore sessions
and security-stamp-bound action tokens (including those present in the backup).
Users must sign in again and request new action links.

The command requires an existing configured target database, validates the
input before changing that target, acquires SQLite exclusive locking mode, and
refuses a busy target after a bounded one-second lock attempt. Exclusive locking persists across
the commit needed before invoking SQLite's backup API. SQLite locks are the
guardrail, not a process supervisor: the tool cannot identify a server process
that has no database connection open. Stopping the server remains an operator
requirement. Do not run another command or restart an instance until restore
finishes.

Before replacement, a consistent
`<database>.before-restore-<timestamp>-<unique id>.bak` preserves the current
target, including committed WAL changes. The online backup API then restores
the validated input into the locked target; it does not replace the main file
while ignoring stale WAL sidecars. SQLite provides transactional destination
replacement. While retaining the exclusive lock, a separate transaction rotates
every restored profile's `SecurityStamp` to a newly generated random GUID and
performs the post-restore integrity/schema check before committing and reporting
success. Other restored profile fields and application content are unchanged.
For a legacy backup without `SecurityStamp`, this transaction adds that column
and initializes every stamp; the normal versioned migration is still required
for the remaining account schema. Input and safety backups remain unchanged.

Snapshot replacement and stamp rotation are separate SQLite transactions, both
protected by the exclusive lock. On any failure, including stamp rotation,
keep the server stopped: the restored snapshot may already be present without
completed session invalidation. Keep the error and safety backup and investigate before
restarting; do not delete WAL/SHM files manually.

After restoring, run `--database migrate` if necessary, start the server with
production validation enabled, and verify account access and representative
content. Practice this procedure against a separate configured database before
depending on it for disaster recovery.

## Focused checks

No additional test packages are needed:

```powershell
$env:DOTNET_ROOT = Join-Path $env:LOCALAPPDATA 'Microsoft\dotnet'
& "$env:DOTNET_ROOT\dotnet.exe" run --project .\tests\DatabaseOperationsChecks\DatabaseOperationsChecks.csproj
```

The console checks cover fresh/legacy/current databases, transactional rollback,
repeat initialization, validation, randomized account stamps, report indexes
and foreign keys, committed WAL backup/restore, unique post-restore stamp
rotation with profile/content preservation (including legacy backups),
pre-restore preservation, busy
target refusal, invalid syntax, required confirmation and no-overwrite behavior.

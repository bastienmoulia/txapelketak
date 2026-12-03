#!/usr/bin/env node
/**
 * Migrates admin/organizer users from the legacy top-level `users` collection
 * to `tournaments/{tournamentId}/users/{token}`.
 *
 * Usage (from the `functions/` folder):
 *   node scripts/migrate-users.mjs [--database=test] [--apply] [--delete-old]
 *
 * - Without --apply, nothing is written (dry run).
 * - --delete-old removes the legacy `users` documents once copied (requires --apply).
 * - Credentials: `gcloud auth application-default login` or GOOGLE_APPLICATION_CREDENTIALS.
 *   Set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 to run against the local emulator.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, '').split('=');
    return [key, value ?? true];
  }),
);
const databaseId = typeof args.get('database') === 'string' ? args.get('database') : '(default)';
const apply = args.has('apply');
const deleteOld = args.has('delete-old');
const projectId = process.env.GCLOUD_PROJECT ?? 'txapelketak-ac529';

if (deleteOld && !apply) {
  console.error('--delete-old requires --apply');
  process.exit(1);
}

initializeApp({ projectId });
const db = getFirestore(databaseId);

console.log(
  `Project ${projectId}, database ${databaseId}, mode ${apply ? 'APPLY' : 'DRY RUN'}` +
    (deleteOld ? ' + delete legacy users' : ''),
);

const legacyUsers = await db.collection('users').get();
const stats = { migrated: 0, alreadyMigrated: 0, skipped: 0, deleted: 0 };

for (const legacyDoc of legacyUsers.docs) {
  const data = legacyDoc.data();
  const tournamentRef = data.refTournament;
  const token = data.token;
  const label = `users/${legacyDoc.id} (${data.username ?? '?'})`;

  if (!tournamentRef || typeof tournamentRef.path !== 'string') {
    console.warn(`SKIP ${label}: missing refTournament`);
    stats.skipped++;
    continue;
  }
  if (typeof token !== 'string' || token.length < 20 || token.includes('/')) {
    console.warn(`SKIP ${label}: invalid token`);
    stats.skipped++;
    continue;
  }
  if (data.role !== 'admin' && data.role !== 'organizer') {
    console.warn(`SKIP ${label}: invalid role "${data.role}"`);
    stats.skipped++;
    continue;
  }

  const tournamentSnap = await tournamentRef.get();
  if (!tournamentSnap.exists) {
    console.warn(`SKIP ${label}: tournament ${tournamentRef.id} not found`);
    stats.skipped++;
    continue;
  }

  const targetRef = tournamentRef.collection('users').doc(token);
  const targetSnap = await targetRef.get();

  if (targetSnap.exists) {
    console.log(`OK   ${label}: already migrated`);
    stats.alreadyMigrated++;
  } else {
    console.log(`MOVE ${label} -> tournaments/${tournamentRef.id}/users/<token>`);
    if (apply) {
      await targetRef.set({
        refTournament: tournamentRef,
        username: typeof data.username === 'string' ? data.username : '',
        email: typeof data.email === 'string' ? data.email : '',
        token,
        role: data.role,
      });
    }
    stats.migrated++;
  }

  if (deleteOld) {
    await legacyDoc.ref.delete();
    stats.deleted++;
  }
}

console.log(
  `\nDone: ${stats.migrated} to migrate/migrated, ${stats.alreadyMigrated} already migrated, ` +
    `${stats.skipped} skipped, ${stats.deleted} legacy deleted.`,
);
if (!apply) {
  console.log('Dry run only. Re-run with --apply to write changes.');
}

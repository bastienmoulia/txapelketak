#!/usr/bin/env node
/**
 * Adds the default public visibility value to legacy poule and playoff documents.
 * Usage (from the `functions/` folder):
 *   node scripts/migrate-phase-visibility.mjs [--database=test] [--apply]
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
const projectId = process.env.GCLOUD_PROJECT ?? 'txapelketak-ac529';

initializeApp({ projectId });
const db = getFirestore(databaseId);
const updates = [];

for (const tournament of (await db.collection('tournaments').get()).docs) {
  for (const serie of (await tournament.ref.collection('series').get()).docs) {
    for (const collectionName of ['poules', 'playoffs']) {
      for (const phase of (await serie.ref.collection(collectionName).get()).docs) {
        const hiddenFromVisitors = phase.data().hiddenFromVisitors === true;
        const phaseNeedsUpdate = typeof phase.data().hiddenFromVisitors !== 'boolean';
        if (phaseNeedsUpdate) {
          updates.push(phase.ref.path);
          console.log(`SET ${phase.ref.path}/hiddenFromVisitors = ${hiddenFromVisitors}`);
          if (apply) {
            await phase.ref.update({ hiddenFromVisitors });
          }
        }

        for (const game of (await phase.ref.collection('games').get()).docs) {
          if (game.data().hiddenFromVisitors !== hiddenFromVisitors) {
            updates.push(game.ref.path);
            console.log(`SET ${game.ref.path}/hiddenFromVisitors = ${hiddenFromVisitors}`);
            if (apply) {
              await game.ref.update({ hiddenFromVisitors });
            }
          }
        }
      }
    }
  }
}

console.log(
  `\nDone: ${updates.length} phase/game documents ${apply ? 'updated' : 'to update'} in ${databaseId}.`,
);
if (!apply) {
  console.log('Dry run only. Re-run with --apply to write changes.');
}

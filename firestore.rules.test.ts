import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const TOURNAMENT_ID = 't1';
const ADMIN_TOKEN = 'admin-token-0123456789abcdef';
const ORGANIZER_TOKEN = 'organizer-token-0123456789abcdef';

let testEnv: RulesTestEnvironment;

function db(uid?: string) {
  return uid
    ? testEnv.authenticatedContext(uid).firestore()
    : testEnv.unauthenticatedContext().firestore();
}

function tournamentData(status = 'ongoing', createdBy = 'creator') {
  return {
    name: 'Pala',
    description: '',
    status,
    createdAt: '2026-01-01T00:00:00.000Z',
    createdBy,
  };
}

function userData(firestore: ReturnType<typeof db>, token: string, role = 'admin') {
  return {
    refTournament: doc(firestore, 'tournaments', TOURNAMENT_ID),
    username: 'someone',
    email: 'someone@example.com',
    token,
    role,
  };
}

async function seed(status = 'ongoing'): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'tournaments', TOURNAMENT_ID), tournamentData(status));
    await setDoc(
      doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', ADMIN_TOKEN),
      userData(firestore, ADMIN_TOKEN, 'admin'),
    );
    await setDoc(
      doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', ORGANIZER_TOKEN),
      userData(firestore, ORGANIZER_TOKEN, 'organizer'),
    );
    await setDoc(doc(firestore, 'tournaments', TOURNAMENT_ID, 'teams', 'team1'), { name: 'A' });
  });
}

async function openSession(uid: string, token: string): Promise<void> {
  await assertSucceeds(
    setDoc(doc(db(uid), 'tournaments', TOURNAMENT_ID, 'sessions', uid), { token }),
  );
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-txapelketak',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

describe('public read access', () => {
  it('lets anonymous visitors read tournament data without signing in', async () => {
    await seed();
    await assertSucceeds(getDoc(doc(db(), 'tournaments', TOURNAMENT_ID)));
    await assertSucceeds(getDocs(collection(db(), 'tournaments', TOURNAMENT_ID, 'teams')));
  });

  it('never lets visitors list tokens', async () => {
    await seed();
    await assertFails(getDocs(collection(db(), 'tournaments', TOURNAMENT_ID, 'users')));
    await assertFails(getDocs(collection(db('visitor'), 'tournaments', TOURNAMENT_ID, 'users')));
  });

  it('lets someone who knows the token read the matching user', async () => {
    await seed();
    await assertSucceeds(getDoc(doc(db(), 'tournaments', TOURNAMENT_ID, 'users', ADMIN_TOKEN)));
  });
});

describe('write access', () => {
  it('rejects writes without a valid session', async () => {
    await seed();
    await assertFails(setDoc(doc(db(), 'tournaments', TOURNAMENT_ID, 'teams', 'x'), { name: 'X' }));
    await assertFails(
      setDoc(doc(db('visitor'), 'tournaments', TOURNAMENT_ID, 'teams', 'x'), { name: 'X' }),
    );
    await assertFails(
      deleteDoc(doc(db('visitor'), 'tournaments', TOURNAMENT_ID, 'teams', 'team1')),
    );
  });

  it('rejects a session with an unknown token', async () => {
    await seed();
    await assertFails(
      setDoc(doc(db('hacker'), 'tournaments', TOURNAMENT_ID, 'sessions', 'hacker'), {
        token: 'guessed-token-0123456789abcdef',
      }),
    );
  });

  it('rejects writing a session for another uid', async () => {
    await seed();
    await assertFails(
      setDoc(doc(db('hacker'), 'tournaments', TOURNAMENT_ID, 'sessions', 'victim'), {
        token: ADMIN_TOKEN,
      }),
    );
  });

  it('keeps sessions private', async () => {
    await seed();
    await openSession('admin', ADMIN_TOKEN);
    await assertFails(getDoc(doc(db('other'), 'tournaments', TOURNAMENT_ID, 'sessions', 'admin')));
    await assertFails(getDoc(doc(db(), 'tournaments', TOURNAMENT_ID, 'sessions', 'admin')));
  });

  it('lets an organizer manage games data but not users', async () => {
    await seed();
    await openSession('orga', ORGANIZER_TOKEN);
    const firestore = db('orga');
    await assertSucceeds(
      setDoc(doc(firestore, 'tournaments', TOURNAMENT_ID, 'teams', 'x'), { name: 'X' }),
    );
    await assertFails(getDocs(collection(firestore, 'tournaments', TOURNAMENT_ID, 'users')));
    await assertFails(
      setDoc(
        doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', 'new-token-0123456789abcdef'),
        userData(firestore, 'new-token-0123456789abcdef', 'admin'),
      ),
    );
    await assertFails(updateDoc(doc(firestore, 'tournaments', TOURNAMENT_ID), { name: 'Hacked' }));
  });

  it('lets an admin manage users and the tournament', async () => {
    await seed();
    await openSession('admin', ADMIN_TOKEN);
    const firestore = db('admin');
    const newToken = 'new-token-0123456789abcdef';
    await assertSucceeds(getDocs(collection(firestore, 'tournaments', TOURNAMENT_ID, 'users')));
    await assertSucceeds(
      setDoc(
        doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', newToken),
        userData(firestore, newToken, 'organizer'),
      ),
    );
    await assertFails(
      updateDoc(doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', newToken), {
        token: 'changed-token-0123456789abcdef',
      }),
    );
    await assertSucceeds(updateDoc(doc(firestore, 'tournaments', TOURNAMENT_ID), { name: 'New' }));
  });

  it('revokes access when the user is deleted', async () => {
    await seed();
    await openSession('orga', ORGANIZER_TOKEN);
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await deleteDoc(
        doc(context.firestore(), 'tournaments', TOURNAMENT_ID, 'users', ORGANIZER_TOKEN),
      );
    });
    await assertFails(
      setDoc(doc(db('orga'), 'tournaments', TOURNAMENT_ID, 'teams', 'x'), { name: 'X' }),
    );
  });
});

describe('tournament creation', () => {
  it('lets the creator bootstrap the first admin while waiting for validation', async () => {
    const firestore = db('creator');
    await assertSucceeds(
      setDoc(doc(firestore, 'tournaments', TOURNAMENT_ID), tournamentData('waitingValidation')),
    );
    await assertSucceeds(
      setDoc(
        doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', ADMIN_TOKEN),
        userData(firestore, ADMIN_TOKEN, 'admin'),
      ),
    );
  });

  it('requires the creator to be signed in as themselves', async () => {
    await assertFails(
      setDoc(doc(db(), 'tournaments', TOURNAMENT_ID), tournamentData('waitingValidation')),
    );
    await assertFails(
      setDoc(
        doc(db('someone'), 'tournaments', TOURNAMENT_ID),
        tournamentData('waitingValidation', 'creator'),
      ),
    );
  });

  it('forbids others to bootstrap an admin', async () => {
    await seed('waitingValidation');
    const firestore = db('stranger');
    const token = 'stranger-token-0123456789abcdef';
    await assertFails(
      setDoc(
        doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', token),
        userData(firestore, token, 'admin'),
      ),
    );
  });

  it('closes the bootstrap once the tournament is validated', async () => {
    await seed('ongoing');
    const firestore = db('creator');
    const token = 'late-token-0123456789abcdef';
    await assertFails(
      setDoc(
        doc(firestore, 'tournaments', TOURNAMENT_ID, 'users', token),
        userData(firestore, token, 'admin'),
      ),
    );
  });
});

describe('legacy collections', () => {
  it('denies the old top-level users collection', async () => {
    await assertFails(getDocs(collection(db(), 'users')));
  });
});

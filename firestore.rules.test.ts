import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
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
    const serieRef = doc(firestore, 'tournaments', TOURNAMENT_ID, 'series', 'serie1');
    await setDoc(serieRef, { name: 'Series' });
    const visiblePouleRef = doc(serieRef, 'poules', 'visible');
    const hiddenPouleRef = doc(serieRef, 'poules', 'hidden');
    await setDoc(visiblePouleRef, { name: 'Visible', hiddenFromVisitors: false, refTeams: [] });
    await setDoc(hiddenPouleRef, { name: 'Hidden', hiddenFromVisitors: true, refTeams: [] });
    await setDoc(doc(serieRef, 'poules', 'legacy'), { name: 'Legacy', refTeams: [] });
    await setDoc(doc(visiblePouleRef, 'games', 'game1'), {
      score1: 1,
      hiddenFromVisitors: false,
    });
    await setDoc(doc(visiblePouleRef, 'games', 'legacy'), { score1: 5 });
    await setDoc(doc(hiddenPouleRef, 'games', 'game1'), {
      score1: 2,
      hiddenFromVisitors: true,
    });
    await setDoc(doc(hiddenPouleRef, 'games', 'inconsistent'), {
      score1: 3,
      hiddenFromVisitors: false,
    });
    const visiblePlayoffRef = doc(serieRef, 'playoffs', 'visible');
    const hiddenPlayoffRef = doc(serieRef, 'playoffs', 'hidden');
    await setDoc(visiblePlayoffRef, {
      name: 'Visible',
      hiddenFromVisitors: false,
      orderedTeamRefs: [],
      size: 4,
    });
    await setDoc(hiddenPlayoffRef, {
      name: 'Hidden',
      hiddenFromVisitors: true,
      orderedTeamRefs: [],
    });
    await setDoc(doc(visiblePlayoffRef, 'games', 'game1'), {
      score1: 3,
      hiddenFromVisitors: false,
      roundSize: 2,
    });
    await setDoc(doc(visiblePlayoffRef, 'games', 'firstRound'), {
      hiddenFromVisitors: false,
      roundSize: 4,
    });
    await setDoc(doc(hiddenPlayoffRef, 'games', 'game1'), {
      score1: 4,
      hiddenFromVisitors: true,
    });
    await setDoc(doc(hiddenPlayoffRef, 'games', 'inconsistent'), {
      score1: 5,
      hiddenFromVisitors: false,
    });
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
    await assertSucceeds(
      getDocs(
        query(collection(db(), 'tournaments'), where('status', 'in', ['ongoing', 'archived'])),
      ),
    );
    await assertFails(getDocs(collection(db(), 'tournaments')));
  });

  it('hides tournaments awaiting validation from public reads', async () => {
    await seed('waitingValidation');
    await assertFails(getDoc(doc(db(), 'tournaments', TOURNAMENT_ID)));
    await openSession('admin', ADMIN_TOKEN);
    await assertSucceeds(getDoc(doc(db('admin'), 'tournaments', TOURNAMENT_ID)));
  });

  it('keeps hidden phases and their games private from visitors', async () => {
    await seed();
    const serie = doc(db(), 'tournaments', TOURNAMENT_ID, 'series', 'serie1');
    const poules = collection(serie, 'poules');
    const playoffs = collection(serie, 'playoffs');
    await assertFails(getDoc(doc(poules, 'hidden')));
    await assertFails(getDoc(doc(poules, 'legacy')));
    await assertFails(getDoc(doc(playoffs, 'hidden')));
    await assertSucceeds(getDocs(query(poules, where('hiddenFromVisitors', '==', false))));
    await assertSucceeds(getDocs(query(playoffs, where('hiddenFromVisitors', '==', false))));
    await assertSucceeds(getDoc(doc(poules, 'visible', 'games', 'game1')));
    await assertSucceeds(getDoc(doc(playoffs, 'visible', 'games', 'game1')));
    await assertFails(getDoc(doc(poules, 'hidden', 'games', 'game1')));
    await assertFails(getDoc(doc(playoffs, 'hidden', 'games', 'game1')));
    await assertFails(getDoc(doc(poules, 'hidden', 'games', 'inconsistent')));
    await assertFails(getDoc(doc(playoffs, 'hidden', 'games', 'inconsistent')));
    await assertFails(getDoc(doc(poules, 'visible', 'games', 'legacy')));
    await assertSucceeds(
      getDocs(
        query(
          collection(doc(poules, 'visible'), 'games'),
          where('hiddenFromVisitors', '==', false),
        ),
      ),
    );
    await assertFails(
      getDocs(
        query(collection(doc(poules, 'hidden'), 'games'), where('hiddenFromVisitors', '==', false)),
      ),
    );
    await assertFails(
      getDocs(
        query(
          collection(doc(playoffs, 'hidden'), 'games'),
          where('hiddenFromVisitors', '==', false),
        ),
      ),
    );

    await openSession('admin', ADMIN_TOKEN);
    const adminSerie = doc(db('admin'), 'tournaments', TOURNAMENT_ID, 'series', 'serie1');
    const adminPoules = collection(adminSerie, 'poules');
    const adminPlayoffs = collection(adminSerie, 'playoffs');
    await assertSucceeds(getDocs(adminPoules));
    await assertSucceeds(getDocs(adminPlayoffs));
    await assertSucceeds(
      getDoc(
        doc(
          db('admin'),
          'tournaments',
          TOURNAMENT_ID,
          'series',
          'serie1',
          'poules',
          'hidden',
          'games',
          'game1',
        ),
      ),
    );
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
  it('requires game visibility to match its phase, including atomic visibility changes', async () => {
    await seed();
    await openSession('admin', ADMIN_TOKEN);
    const firestore = db('admin');
    const hiddenPoule = doc(
      firestore,
      'tournaments',
      TOURNAMENT_ID,
      'series',
      'serie1',
      'poules',
      'hidden',
    );
    const hiddenGame = doc(hiddenPoule, 'games', 'game1');

    await assertFails(
      setDoc(doc(hiddenPoule, 'games', 'mismatched'), {
        hiddenFromVisitors: false,
      }),
    );

    const batch = writeBatch(firestore);
    batch.update(hiddenPoule, { hiddenFromVisitors: false });
    batch.update(hiddenGame, { hiddenFromVisitors: false });
    await assertSucceeds(batch.commit());
    await assertSucceeds(
      getDoc(
        doc(
          db(),
          'tournaments',
          TOURNAMENT_ID,
          'series',
          'serie1',
          'poules',
          'hidden',
          'games',
          'game1',
        ),
      ),
    );
  });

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

  it('lets an organizer edit match results and advance a playoff team without changing structure', async () => {
    await seed();
    await openSession('orga', ORGANIZER_TOKEN);
    const firestore = db('orga');
    const tournament = doc(firestore, 'tournaments', TOURNAMENT_ID);
    const series = doc(tournament, 'series', 'serie1');
    const poule = doc(series, 'poules', 'visible');
    const playoff = doc(series, 'playoffs', 'visible');
    const pouleGame = doc(poule, 'games', 'game1');
    const playoffGame = doc(playoff, 'games', 'game1');
    const team = doc(tournament, 'teams', 'team1');
    await assertSucceeds(
      updateDoc(pouleGame, {
        refTeam1: null,
        refTeam2: null,
        isBye: false,
        scoreTeam1: 10,
        scoreTeam2: 8,
        date: new Date(),
        referees: ['Referee'],
        comment: 'Result confirmed',
        scoreHistory: [],
      }),
    );
    await assertSucceeds(updateDoc(playoffGame, { refTeam1: team }));
    await assertFails(updateDoc(pouleGame, { refTeam1: team }));
    await assertFails(updateDoc(doc(playoff, 'games', 'firstRound'), { refTeam1: team }));
    await assertFails(updateDoc(playoffGame, { refTeam1: null }));
    await assertFails(updateDoc(playoffGame, { isBye: true }));
    await assertFails(updateDoc(playoffGame, { roundSize: 16 }));
    await assertFails(updateDoc(playoffGame, { hiddenFromVisitors: true }));
    await assertFails(updateDoc(poule, { hiddenFromVisitors: true }));
    await assertFails(updateDoc(playoff, { hiddenFromVisitors: true }));
    await assertFails(updateDoc(series, { name: 'Renamed' }));
    await assertFails(updateDoc(team, { name: 'Renamed' }));
    await assertFails(deleteDoc(team));
    await assertFails(deleteDoc(pouleGame));
    await assertFails(deleteDoc(playoffGame));
    await assertFails(
      setDoc(doc(poule, 'games', 'new'), { hiddenFromVisitors: false, scoreTeam1: 1 }),
    );
    await assertFails(setDoc(doc(playoff, 'games', 'new'), { hiddenFromVisitors: false }));
    await assertFails(setDoc(doc(tournament, 'timeSlots', 'new'), { date: new Date() }));
  });

  it('lets an organizer neither list users nor manage access or tournament settings', async () => {
    await seed();
    await openSession('orga', ORGANIZER_TOKEN);
    const firestore = db('orga');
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

  it('revokes known links and existing sessions after an admin token is replaced', async () => {
    await seed();
    await openSession('admin', ADMIN_TOKEN);
    const replacement = 'replacement-admin-token-0123456789abcdef';
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const firestore = context.firestore();
      const users = collection(firestore, 'tournaments', TOURNAMENT_ID, 'users');
      const batch = writeBatch(firestore);
      batch.set(doc(users, replacement), userData(firestore, replacement));
      batch.delete(doc(users, ADMIN_TOKEN));
      await batch.commit();
    });
    const firestore = db('admin');
    const tournament = doc(firestore, 'tournaments', TOURNAMENT_ID);
    await assertFails(updateDoc(tournament, { name: 'Revoked session' }));
    await assertFails(setDoc(doc(tournament, 'sessions', 'admin'), { token: ADMIN_TOKEN }));
    await openSession('admin', replacement);
    await assertSucceeds(updateDoc(tournament, { name: 'Replacement session' }));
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

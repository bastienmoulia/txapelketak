import { EnvironmentInjector, inject, Injectable, runInInjectionContext } from '@angular/core';
import {
  arrayRemove,
  arrayUnion,
  collection,
  collectionSnapshots,
  deleteDoc,
  doc,
  docSnapshots,
  DocumentReference,
  Firestore,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  addDoc,
  writeBatch,
  where,
} from '@angular/fire/firestore';
import { Auth, signInAnonymously } from '@angular/fire/auth';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { map, Observable, of, throwError } from 'rxjs';
import { Tournament, TournamentStatus, User } from '../../home/tournament.interface';
import { TournamentYamlData } from '../../admin/types/shared/admin-import-export/admin-import-export';
import {
  Game,
  GameScoreHistoryActor,
  GameScoreHistoryChange,
  GameScoreHistoryEntry,
  Team,
  TimeSlot,
} from '../../tournaments/models';
import { environment } from '../../../environments/environment';
import { getPlayoffRoundKey } from '../utils/playoff-label';

export interface ContactIssueRequest {
  name: string;
  githubUsername?: string;
  subject: string;
  message: string;
  locale: string;
  website?: string;
}

export interface ContactIssueResponse {
  issueNumber: number;
  issueUrl: string;
}

export interface UpdateGameOptions {
  changedBy?: GameScoreHistoryActor;
}

@Injectable({
  providedIn: 'root',
})
export class FirebaseService {
  private firestore = inject(Firestore, { optional: true });
  private functions = inject(Functions, { optional: true });
  private auth = inject(Auth, { optional: true });
  private environmentInjector = inject(EnvironmentInjector);

  isAvailable(): boolean {
    return !!this.firestore;
  }

  watchTournaments(showHidden = false): Observable<Tournament[]> {
    console.debug('[Firestore] watchTournaments: starting listener on tournaments collection');
    if (!this.firestore) {
      console.debug('[Firestore] watchTournaments: firestore unavailable');
      return throwError(() => new Error('Firestore unavailable'));
    }

    const tournamentsRef = collection(this.firestore, 'tournaments');
    const q = query(tournamentsRef, where('status', 'in', ['ongoing', 'archived']));

    return collectionSnapshots(q).pipe(
      map((snapshots) =>
        snapshots
          .map((snap) => ({ ref: snap.ref, ...snap.data() }) as Tournament)
          .filter((tournament) => showHidden || !tournament.name.startsWith('_')),
      ),
    );
  }

  watchTournamentById(tournamentId: string): Observable<Tournament | null> {
    console.debug(`[Firestore] watchTournamentById: tournamentId=${tournamentId}`);
    if (!this.firestore) {
      console.debug('[Firestore] watchTournamentById: firestore unavailable');
      return of(null);
    }

    const tournamentRef = doc(this.firestore, 'tournaments', tournamentId);
    return docSnapshots(tournamentRef).pipe(
      map((snap) => (snap.exists() ? ({ ref: snap.ref, ...snap.data() } as Tournament) : null)),
    );
  }

  /**
   * Signs the browser in anonymously (no visible account) so that security rules can link
   * write operations to the secret token of the private URL.
   */
  async ensureSignedIn(): Promise<string> {
    if (!this.auth) {
      throw new Error('Auth unavailable');
    }

    return runInInjectionContext(this.environmentInjector, async () => {
      await this.auth!.authStateReady();
      if (this.auth!.currentUser) {
        return this.auth!.currentUser.uid;
      }
      console.debug('[Auth] signInAnonymously');
      const credential = await signInAnonymously(this.auth!);
      return credential.user.uid;
    });
  }

  async getUserByTournamentAndToken(tournamentId: string, token: string): Promise<User | null> {
    console.debug(`[Firestore] getUserByTournamentAndToken: tournamentId=${tournamentId}`);
    if (!this.firestore) {
      return null;
    }

    const userRef = doc(this.firestore, 'tournaments', tournamentId, 'users', token);
    const snapshot = await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] getDoc: tournament user by token`);
      return getDoc(userRef);
    });

    if (!snapshot.exists()) {
      console.debug(`[Firestore] getUserByTournamentAndToken: no user found`);
      return null;
    }

    const uid = await this.ensureSignedIn();
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] setDoc: tournament session`);
      await setDoc(doc(this.firestore!, 'tournaments', tournamentId, 'sessions', uid), { token });
    });

    console.debug(`[Firestore] getUserByTournamentAndToken: user found`);
    return { ...(snapshot.data() as User), ref: snapshot.ref };
  }

  async getTournamentById(tournamentId: string): Promise<Tournament | null> {
    console.debug(`[Firestore] getTournamentById: tournamentId=${tournamentId}`);
    if (!this.firestore) {
      return null;
    }

    const tournamentRef = doc(this.firestore, 'tournaments', tournamentId);
    const snapshot = await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] getDoc: tournaments/${tournamentId}`);
      return getDoc(tournamentRef);
    });

    if (!snapshot.exists()) {
      console.debug(`[Firestore] getTournamentById: tournament not found`);
      return null;
    }

    console.debug(`[Firestore] getTournamentById: tournament found`, snapshot.data());
    return { ref: snapshot.ref, ...snapshot.data() } as Tournament;
  }

  async getTournamentByIdWithRef(
    tournamentId: string,
  ): Promise<{ tournament: Tournament; ref: DocumentReference } | null> {
    console.debug(`[Firestore] getTournamentByIdWithRef: tournamentId=${tournamentId}`);
    if (!this.firestore) {
      return null;
    }

    const tournamentRef = doc(this.firestore, 'tournaments', tournamentId);
    const snapshot = await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] getDoc: tournaments/${tournamentId}`);
      return getDoc(tournamentRef);
    });

    if (!snapshot.exists()) {
      console.debug(`[Firestore] getTournamentByIdWithRef: tournament not found`);
      return null;
    }

    console.debug(`[Firestore] getTournamentByIdWithRef: tournament found`, snapshot.data());
    const tournament = { ref: snapshot.ref, ...snapshot.data() } as Tournament;
    return {
      tournament,
      ref: snapshot.ref,
    };
  }

  async getTournamentWithCollectionyId(
    tournamentRef: DocumentReference,
    collectionName: string,
  ): Promise<{ tournament: Tournament; ref: DocumentReference } | null> {
    console.debug(`[Firestore] getTournamentWithCollectionyId: collectionName=${collectionName}`);
    const tournamentSnapshot = await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] getDoc: tournament document`);
      return getDoc(tournamentRef);
    });

    if (!tournamentSnapshot.exists()) {
      console.debug(`[Firestore] getTournamentWithCollectionyId: tournament not found`);
      return null;
    }

    const tournament = { ref: tournamentRef, ...tournamentSnapshot.data() } as Tournament;

    return {
      ref: tournamentRef,
      tournament,
    };
  }

  async getTournamentCollection(
    tournamentRef: DocumentReference,
    collectionName: string,
  ): Promise<
    {
      data: unknown;
      ref: DocumentReference;
    }[]
  > {
    return await this.getCollectionFromDocumentRef(tournamentRef, collectionName);
  }

  async getCollectionFromDocumentRef(
    ref: DocumentReference,
    collectionName: string,
    visibleOnly = false,
  ): Promise<
    {
      data: unknown;
      ref: DocumentReference;
    }[]
  > {
    console.debug(`[Firestore] getCollectionFromDocumentRef: collectionName=${collectionName}`);
    const collectionRef = collection(ref, collectionName);
    const source = visibleOnly
      ? query(collectionRef, where('hiddenFromVisitors', '==', false))
      : collectionRef;
    const collectionSnapshot = await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] getDocs: collection ${collectionName}`);
      return getDocs(source);
    });
    const collectionData = collectionSnapshot.docs.map((doc) => ({
      data: doc.data() as unknown,
      ref: doc.ref,
    }));

    return collectionData;
  }

  watchCollectionFromDocumentRef(
    ref: DocumentReference,
    collectionName: string,
    visibleOnly = false,
  ): Observable<{ data: unknown; ref: DocumentReference }[]> {
    console.debug(`[Firestore] watchCollectionFromDocumentRef: ${ref.path}/${collectionName}`);
    if (!this.firestore) {
      return of([]);
    }
    const collectionRef = collection(ref, collectionName);
    const source = visibleOnly
      ? query(collectionRef, where('hiddenFromVisitors', '==', false))
      : collectionRef;
    return collectionSnapshots(source).pipe(
      map((snapshots) =>
        snapshots.map((snap) => ({
          data: snap.data(),
          ref: snap.ref,
        })),
      ),
    );
  }

  async updateTournamentInfo(
    ref: DocumentReference,
    info: { name: string; description: string; matchDurationMinutes?: number },
  ): Promise<void> {
    console.debug(`[Firestore] updateTournamentInfo: name=${info.name}`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: tournament info`);
      await updateDoc(ref, {
        name: info.name,
        description: info.description,
        matchDurationMinutes: info.matchDurationMinutes ?? 60,
      });
    });
  }

  async updateTournamentStatus(ref: DocumentReference, status: TournamentStatus): Promise<void> {
    console.debug(`[Firestore] updateTournamentStatus: status=${status}`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: tournament status`);
      await updateDoc(ref, { status });
    });
  }

  async createTournament(tournament: Omit<Tournament, 'ref'>): Promise<DocumentReference | null> {
    console.debug(`[Firestore] createTournament: ${tournament.name}`);
    if (!this.firestore) {
      return null;
    }

    const createdBy = await this.ensureSignedIn();
    const docRef = await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] addDoc: tournaments`);
      return addDoc(collection(this.firestore!, 'tournaments'), { ...tournament, createdBy });
    });
    return docRef;
  }

  async createUser(user: User): Promise<DocumentReference | null> {
    console.debug(`[Firestore] createUser: ${user.username}`);
    if (!this.firestore) {
      return null;
    }

    const userRef = doc(user.refTournament, 'users', user.token);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] setDoc: tournament user`);
      await setDoc(userRef, {
        refTournament: user.refTournament,
        username: user.username,
        email: user.email,
        token: user.token,
        role: user.role,
      });
    });
    return userRef;
  }

  async getUsersByTournament(tournamentRef: DocumentReference): Promise<User[]> {
    console.debug(`[Firestore] getUsersByTournament: fetching users`);
    if (!this.firestore) {
      return [];
    }

    const snapshot = await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] getDocs: tournament users`);
      return getDocs(collection(tournamentRef, 'users'));
    });
    return snapshot.docs.map((d) => ({ ...(d.data() as User), ref: d.ref }));
  }

  async updateUser(ref: DocumentReference, userData: Partial<Omit<User, 'ref'>>): Promise<void> {
    console.debug(`[Firestore] updateUser: updating user document`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: user`);
      await updateDoc(ref, userData as Record<string, unknown>);
    });
  }

  async deleteUserDoc(ref: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deleteUserDoc: deleting user document`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: user`);
      await deleteDoc(ref);
    });
  }

  async addTeamToTournament(
    tournamentRef: DocumentReference,
    teamName: string,
    comment?: string,
  ): Promise<Team> {
    console.debug(`[Firestore] addTeamToTournament: ${teamName}`);
    const teamDocRef = doc(collection(tournamentRef, 'teams'));
    const team: Team = { ref: teamDocRef, name: teamName, ...(comment ? { comment } : {}) };
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] setDoc: team`);
      await setDoc(teamDocRef, { name: teamName, ...(comment ? { comment } : {}) });
    });
    return team;
  }

  async updateTeamInTournament(tournamentRef: DocumentReference, team: Team): Promise<void> {
    console.debug(`[Firestore] updateTeamInTournament: ${team.name}`);
    const teamDocRef = doc(collection(tournamentRef, 'teams'), team.ref.id);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: team`);
      await updateDoc(teamDocRef, { name: team.name, comment: team.comment ?? null });
    });
  }

  async deleteTeamFromTournament(tournamentRef: DocumentReference, teamRef: string): Promise<void> {
    console.debug(`[Firestore] deleteTeamFromTournament: id=${teamRef}`);
    const teamDocRef = doc(collection(tournamentRef, 'teams'), teamRef);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: team`);
      await deleteDoc(teamDocRef);
    });
  }

  async queueMail(to: string, subject: string, html: string): Promise<void> {
    console.debug(`[Firestore] queueMail: to=${to}`);
    if (!this.firestore) {
      return;
    }

    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] addDoc: mail`);
      await addDoc(collection(this.firestore!, 'mail'), {
        to,
        message: {
          subject,
          html,
        },
      });
    });
  }

  async addSeriesToTournament(
    tournamentRef: DocumentReference,
    name: string,
  ): Promise<DocumentReference> {
    console.debug(`[Firestore] addSeriesToTournament: ${name}`);
    const serieDocRef = doc(collection(tournamentRef, 'series'));
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] setDoc: serie`);
      await setDoc(serieDocRef, { name });
    });
    return serieDocRef;
  }

  async updateSerieInTournament(serieRef: DocumentReference, name: string): Promise<void> {
    console.debug(`[Firestore] updateSerieInTournament: ${name}`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: serie`);
      await updateDoc(serieRef, { name });
    });
  }

  async deleteSerieFromTournament(serieRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deleteSerieFromTournament: deleting serie and nested poules`);
    await this.deletePoulesFromSerie(serieRef);
    await this.deletePlayoffsFromSerie(serieRef);

    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: serie`);
      await deleteDoc(serieRef);
    });
  }

  async deletePoulesFromSerie(serieRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deletePoulesFromSerie: deleting all poules and nested games`);
    const pouleDocs = await this.getCollectionFromDocumentRef(serieRef, 'poules');
    const pouleRefs = pouleDocs.map((pouleDoc) => pouleDoc.ref);

    for (const pouleRef of pouleRefs) {
      await this.deletePouleGames(pouleRef);
    }

    await this.deleteDocumentRefsInBatches(pouleRefs, 'poule');
  }

  async deletePlayoffsFromSerie(serieRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deletePlayoffsFromSerie: deleting all playoffs and nested games`);
    const playoffDocs = await this.getCollectionFromDocumentRef(serieRef, 'playoffs');
    const playoffRefs = playoffDocs.map((playoffDoc) => playoffDoc.ref);

    for (const playoffRef of playoffRefs) {
      const gameDocs = await this.getCollectionFromDocumentRef(playoffRef, 'games');
      const gameRefs = gameDocs.map((gameDoc) => gameDoc.ref);
      await this.deleteDocumentRefsInBatches(gameRefs, 'playoff game');
    }

    await this.deleteDocumentRefsInBatches(playoffRefs, 'playoff');
  }

  async addPouleToSerie(
    serieRef: DocumentReference,
    name: string,
    hiddenFromVisitors = false,
  ): Promise<DocumentReference> {
    console.debug(`[Firestore] addPouleToSerie: ${name}`);
    const pouleDocRef = doc(collection(serieRef, 'poules'));
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] setDoc: poule`);
      await setDoc(pouleDocRef, { name, refTeams: [], hiddenFromVisitors });
    });
    return pouleDocRef;
  }

  async updatePouleInSerie(
    pouleRef: DocumentReference,
    name: string,
    hiddenFromVisitors = false,
  ): Promise<void> {
    console.debug(`[Firestore] updatePouleInSerie: ${name}`);
    await this.updatePhaseVisibility(pouleRef, { name, hiddenFromVisitors }, hiddenFromVisitors);
  }

  async deletePouleFromSerie(pouleRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deletePouleFromSerie: deleting poule and nested games`);
    await this.deletePouleGames(pouleRef);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: poule`);
      await deleteDoc(pouleRef);
    });
  }

  async addTeamRefToPoule(pouleRef: DocumentReference, teamRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] addTeamRefToPoule: adding team to poule`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: poule (arrayUnion)`);
      await updateDoc(pouleRef, { refTeams: arrayUnion(teamRef) });
    });
  }

  async removeTeamRefFromPoule(
    pouleRef: DocumentReference,
    teamRef: DocumentReference,
  ): Promise<void> {
    console.debug(`[Firestore] removeTeamRefFromPoule: removing team from poule`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: poule (arrayRemove)`);
      await updateDoc(pouleRef, { refTeams: arrayRemove(teamRef) });
    });
  }

  async deletePouleGames(pouleRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deletePouleGames: deleting all games from poule`);
    const gameDocs = await this.getCollectionFromDocumentRef(pouleRef, 'games');
    const gameRefs = gameDocs.map((gameDoc) => gameDoc.ref);
    await this.deleteDocumentRefsInBatches(gameRefs, 'game');
  }

  async deletePlayoffFromSerie(playoffRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deletePlayoffFromSerie: deleting playoff and nested games`);
    const gameDocs = await this.getCollectionFromDocumentRef(playoffRef, 'games');
    const gameRefs = gameDocs.map((gameDoc) => gameDoc.ref);
    await this.deleteDocumentRefsInBatches(gameRefs, 'playoff game');

    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: playoff`);
      await deleteDoc(playoffRef);
    });
  }

  private async deleteDocumentRefsInBatches(
    refs: DocumentReference[],
    label: string,
  ): Promise<void> {
    if (!this.firestore || refs.length === 0) {
      return;
    }

    // Firestore batched writes are limited to 500 operations per commit.
    const batchSize = 450;
    for (let i = 0; i < refs.length; i += batchSize) {
      const chunk = refs.slice(i, i + batchSize);
      await runInInjectionContext(this.environmentInjector, async () => {
        const batch = writeBatch(this.firestore!);
        for (const ref of chunk) {
          console.debug(`[Firestore] batch deleteDoc: ${label}`);
          batch.delete(ref);
        }
        await batch.commit();
      });
    }
  }

  async updatePlayoffInSerie(
    playoffRef: DocumentReference,
    name: string,
    hiddenFromVisitors = false,
  ): Promise<void> {
    console.debug(`[Firestore] updatePlayoffInSerie: ${name}`);
    await this.updatePhaseVisibility(playoffRef, { name, hiddenFromVisitors }, hiddenFromVisitors);
  }

  private async updatePhaseVisibility(
    phaseRef: DocumentReference,
    phaseData: Record<string, unknown>,
    hiddenFromVisitors: boolean,
  ): Promise<void> {
    if (!this.firestore) {
      throw new Error('Firestore unavailable');
    }

    const games = await runInInjectionContext(this.environmentInjector, () =>
      getDocs(collection(phaseRef, 'games')),
    );
    if (games.size > 499) {
      throw new Error('Cannot change phase visibility when it contains more than 499 games');
    }

    await runInInjectionContext(this.environmentInjector, async () => {
      const batch = writeBatch(this.firestore!);
      batch.update(phaseRef, phaseData);
      for (const game of games.docs) {
        batch.update(game.ref, { hiddenFromVisitors });
      }
      await batch.commit();
    });
  }

  async generatePlayoffsForSerie(
    serieRef: DocumentReference,
    playoffsName: string,
    bracketSize: number,
    orderedTeamRefs: DocumentReference[],
    hiddenFromVisitors = false,
  ): Promise<number> {
    console.debug(`[Firestore] generatePlayoffsForSerie: ${playoffsName}`);

    const playoffDocRef = doc(collection(serieRef, 'playoffs'));
    await runInInjectionContext(this.environmentInjector, async () => {
      await setDoc(playoffDocRef, {
        name: playoffsName,
        orderedTeamRefs,
        size: bracketSize,
        hiddenFromVisitors,
      });
    });

    let totalGeneratedGames = 0;
    let roundSize = bracketSize;

    while (roundSize >= 2) {
      const matchCount = roundSize / 2;

      for (let matchNumber = 1; matchNumber <= matchCount; matchNumber++) {
        const gameDocRef = doc(collection(playoffDocRef, 'games'));
        const gameData: Record<string, unknown> = {
          roundSize,
          matchNumber,
          name: `${getPlayoffRoundKey(roundSize)} ${matchNumber}`,
          isBye: false,
          hiddenFromVisitors,
        };

        if (roundSize === bracketSize) {
          const team1Index = matchNumber - 1;
          const team2Index = bracketSize - matchNumber;
          const team1Ref = orderedTeamRefs[team1Index] ?? null;
          const team2Ref = orderedTeamRefs[team2Index] ?? null;
          if (team1Ref) gameData['refTeam1'] = team1Ref;
          if (team2Ref) gameData['refTeam2'] = team2Ref;
        }

        await runInInjectionContext(this.environmentInjector, async () => {
          await setDoc(gameDocRef, gameData);
        });
        totalGeneratedGames += 1;
      }

      roundSize = Math.floor(roundSize / 2);
    }

    return totalGeneratedGames;
  }

  async addGameToPoule(
    pouleRef: DocumentReference,
    gameData: Omit<Game, 'ref' | 'refTeam1' | 'refTeam2'> & {
      refTeam1: DocumentReference;
      refTeam2: DocumentReference;
    },
  ): Promise<DocumentReference> {
    console.debug(`[Firestore] addGameToPoule: adding game`);
    const gameDocRef = doc(collection(pouleRef, 'games'));
    const pouleSnapshot = await runInInjectionContext(this.environmentInjector, () =>
      getDoc(pouleRef),
    );
    const data: Record<string, unknown> = {
      refTeam1: gameData.refTeam1,
      refTeam2: gameData.refTeam2,
      hiddenFromVisitors: pouleSnapshot.data()?.['hiddenFromVisitors'] === true,
    };
    if (gameData.scoreTeam1 != null) data['scoreTeam1'] = gameData.scoreTeam1;
    if (gameData.scoreTeam2 != null) data['scoreTeam2'] = gameData.scoreTeam2;
    if (gameData.date != null) data['date'] = gameData.date;
    if (gameData.referees != null && gameData.referees.length > 0)
      data['referees'] = gameData.referees;
    if (gameData.comment != null) data['comment'] = gameData.comment;
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] setDoc: game`);
      await setDoc(gameDocRef, data);
    });
    return gameDocRef;
  }

  async updateGame(
    gameRef: DocumentReference,
    gameData: Partial<Omit<Game, 'ref'>>,
    options: UpdateGameOptions = {},
  ): Promise<void> {
    console.debug(`[Firestore] updateGame: updating game`, gameData);
    await runInInjectionContext(this.environmentInjector, async () => {
      await runTransaction(this.firestore!, async (transaction) => {
        const gameSnapshot = await transaction.get(gameRef);
        const previousData = gameSnapshot.exists() ? (gameSnapshot.data() as Partial<Game>) : {};

        const data: Record<string, unknown> = {};
        data['refTeam1'] = gameData.refTeam1 ?? null;
        data['refTeam2'] = gameData.refTeam2 ?? null;
        data['isBye'] = gameData.isBye ?? false;
        data['scoreTeam1'] = gameData.scoreTeam1 ?? null;
        data['scoreTeam2'] = gameData.scoreTeam2 ?? null;
        data['date'] = gameData.date ?? null;
        data['referees'] = gameData.referees?.length ? gameData.referees : null;
        data['comment'] = gameData.comment ?? null;

        const changes = this.buildGameHistoryChanges(previousData, gameData);
        if (changes.length > 0) {
          data['scoreHistory'] = arrayUnion({
            changedAt: new Date(),
            ...(options.changedBy ? { changedBy: options.changedBy } : {}),
            changes,
          } satisfies Omit<GameScoreHistoryEntry, 'changedAt'> & { changedAt: Date });
        }

        console.debug(`[Firestore] updateDoc: game`);
        transaction.update(gameRef, data);
      });
    });
  }

  async setGameTeamSlot(
    gameRef: DocumentReference,
    slot: 'refTeam1' | 'refTeam2',
    teamRef: DocumentReference,
  ): Promise<void> {
    console.debug(`[Firestore] setGameTeamSlot: updating ${slot}`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] updateDoc: game team slot`);
      await updateDoc(gameRef, { [slot]: teamRef });
    });
  }

  async deleteGameFromPoule(gameRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deleteGameFromPoule: deleting game`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: game`);
      await deleteDoc(gameRef);
    });
  }

  async deleteTournamentViaFunction(tournamentId: string, token: string): Promise<void> {
    if (!this.functions) {
      throw new Error('Functions unavailable');
    }
    const callable = httpsCallable<
      { tournamentId: string; token: string; databaseId?: string },
      { success: boolean }
    >(this.functions, 'deleteTournament');
    const databaseId = environment.firestoreDatabase;
    await callable({ tournamentId, token, ...(databaseId !== '(default)' ? { databaseId } : {}) });
  }

  async getAiTimeSlotsProposal(
    tournamentId: string,
    token: string,
    prompt: string,
    currentTimeSlots: string[],
    userTimezone?: string,
  ): Promise<string[]> {
    if (!this.functions) {
      throw new Error('Functions unavailable');
    }
    const callable = httpsCallable<
      {
        tournamentId: string;
        token: string;
        prompt: string;
        currentTimeSlots: string[];
        databaseId?: string;
        userTimezone?: string;
      },
      { proposedTimeSlots: string[] }
    >(this.functions, 'aiTimeSlots');
    const databaseId = environment.firestoreDatabase;
    const result = await callable({
      tournamentId,
      token,
      prompt,
      currentTimeSlots,
      userTimezone,
      ...(databaseId !== '(default)' ? { databaseId } : {}),
    });
    return result.data.proposedTimeSlots;
  }

  async createContactIssue(payload: ContactIssueRequest): Promise<ContactIssueResponse> {
    if (!this.functions) {
      const error = new Error('Functions unavailable') as Error & { code: string };
      error.code = 'functions/unavailable';
      throw error;
    }

    const callable = httpsCallable<ContactIssueRequest, ContactIssueResponse>(
      this.functions,
      'createContactIssue',
    );
    const result = await callable(payload);

    return result.data;
  }

  getCalendarUrl(tournamentId: string, teamId?: string | null, lang?: string): string {
    const base = environment.functionsBaseUrl;
    const databaseId = environment.firestoreDatabase;
    let url = `${base}/exportCalendar?tournamentId=${encodeURIComponent(tournamentId)}`;
    if (databaseId && databaseId !== '(default)') {
      url += `&databaseId=${encodeURIComponent(databaseId)}`;
    }
    if (teamId) {
      url += `&teamId=${encodeURIComponent(teamId)}`;
    }
    if (lang) {
      url += `&lang=${encodeURIComponent(lang)}`;
    }
    return url;
  }

  getCalendarSubscribeUrl(tournamentId: string, teamId?: string | null, lang?: string): string {
    return this.getCalendarUrl(tournamentId, teamId, lang).replace(/^https?:\/\//, 'webcal://');
  }

  /**
   * @deprecated This method is not used anymore since the tournament deletion is now handled by a Firebase Function to ensure all security rules are respected. It can be removed once we are sure the function works correctly and there are no more calls to this method.
   */
  async deleteTournament(tournamentRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deleteTournament: deleting all tournament data`);
    if (!this.firestore) {
      return;
    }

    // Delete all users associated with this tournament
    const users = await this.getUsersByTournament(tournamentRef);
    await Promise.all(users.map((user) => this.deleteUserDoc(user.ref!)));

    // Delete all teams
    const teams = await this.getCollectionFromDocumentRef(tournamentRef, 'teams');
    await Promise.all(
      teams.map((item) =>
        runInInjectionContext(this.environmentInjector, async () => {
          console.debug(`[Firestore] deleteDoc: team (deleteTournament)`);
          await deleteDoc(item.ref);
        }),
      ),
    );

    // Delete all series (with their poules and games)
    const series = await this.getCollectionFromDocumentRef(tournamentRef, 'series');
    await Promise.all(series.map((item) => this.deleteSerieFromTournament(item.ref)));

    // Delete all time slots
    const timeSlots = await this.getCollectionFromDocumentRef(tournamentRef, 'timeSlots');
    await Promise.all(
      timeSlots.map((item) =>
        runInInjectionContext(this.environmentInjector, async () => {
          console.debug(`[Firestore] deleteDoc: timeSlot (deleteTournament)`);
          await deleteDoc(item.ref);
        }),
      ),
    );

    // Delete the tournament document itself
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: tournament`);
      await deleteDoc(tournamentRef);
    });
  }

  async importTournamentData(
    tournamentRef: DocumentReference,
    data: TournamentYamlData,
  ): Promise<void> {
    console.debug(`[Firestore] importTournamentData: starting bulk import`);
    if (!this.firestore) {
      return;
    }

    // Update tournament-level settings from YAML
    if (data.tournament.matchDurationMinutes != null) {
      await runInInjectionContext(this.environmentInjector, async () => {
        console.debug(`[Firestore] updateDoc: tournament matchDurationMinutes (batch import)`);
        await updateDoc(tournamentRef, {
          matchDurationMinutes: data.tournament.matchDurationMinutes,
        });
      });
    }

    // Delete existing teams
    console.debug(`[Firestore] importTournamentData: deleting existing teams`);
    const existingTeams = await this.getCollectionFromDocumentRef(tournamentRef, 'teams');
    await Promise.all(
      existingTeams.map((item) =>
        runInInjectionContext(this.environmentInjector, async () => {
          console.debug(`[Firestore] deleteDoc: team (batch import)`);
          await deleteDoc(item.ref);
        }),
      ),
    );

    // Delete existing series (with their poules and games)
    console.debug(`[Firestore] importTournamentData: deleting existing series`);
    const existingSeries = await this.getCollectionFromDocumentRef(tournamentRef, 'series');
    await Promise.all(existingSeries.map((item) => this.deleteSerieFromTournament(item.ref)));

    // Delete existing time slots
    console.debug(`[Firestore] importTournamentData: deleting existing timeSlots`);
    const existingTimeSlots = await this.getCollectionFromDocumentRef(tournamentRef, 'timeSlots');
    await Promise.all(
      existingTimeSlots.map((item) =>
        runInInjectionContext(this.environmentInjector, async () => {
          console.debug(`[Firestore] deleteDoc: timeSlot (batch import)`);
          await deleteDoc(item.ref);
        }),
      ),
    );

    // Create new teams and build id mapping (yaml id -> new DocumentReference)
    console.debug(`[Firestore] importTournamentData: creating new teams`);
    const teamIdMap = new Map<string, DocumentReference>();
    await Promise.all(
      data.teams.map(async (yamlTeam) => {
        const teamDocRef = doc(collection(tournamentRef, 'teams'));
        await runInInjectionContext(this.environmentInjector, async () => {
          console.debug(`[Firestore] setDoc: team (batch import)`);
          const teamData: Record<string, unknown> = { name: yamlTeam.name };
          if (yamlTeam.comment) {
            teamData['comment'] = yamlTeam.comment;
          }
          await setDoc(teamDocRef, teamData);
        });
        teamIdMap.set(yamlTeam.id, teamDocRef);
      }),
    );

    // Create new series with poules and games
    console.debug(`[Firestore] importTournamentData: creating series with poules and games`);
    for (const yamlSerie of data.series) {
      const serieDocRef = doc(collection(tournamentRef, 'series'));
      await runInInjectionContext(this.environmentInjector, async () => {
        console.debug(`[Firestore] setDoc: serie (batch import)`);
        await setDoc(serieDocRef, { name: yamlSerie.name });
      });

      for (const yamlPoule of yamlSerie.poules ?? []) {
        const refTeams = (yamlPoule.teams ?? [])
          .map((id) => teamIdMap.get(id))
          .filter((ref): ref is DocumentReference => ref != null);

        const pouleDocRef = doc(collection(serieDocRef, 'poules'));
        await runInInjectionContext(this.environmentInjector, async () => {
          console.debug(`[Firestore] setDoc: poule (batch import)`);
          await setDoc(pouleDocRef, {
            name: yamlPoule.name,
            refTeams,
            hiddenFromVisitors: yamlPoule.hiddenFromVisitors === true,
          });
        });

        for (const yamlGame of yamlPoule.games ?? []) {
          const refTeam1 = teamIdMap.get(yamlGame.team1);
          const refTeam2 = teamIdMap.get(yamlGame.team2);
          if (!refTeam1 || !refTeam2) {
            continue;
          }

          const gameDocRef = doc(collection(pouleDocRef, 'games'));
          const gameData: Record<string, unknown> = {
            refTeam1,
            refTeam2,
            hiddenFromVisitors: yamlPoule.hiddenFromVisitors === true,
          };
          if (yamlGame.score1 != null) gameData['scoreTeam1'] = yamlGame.score1;
          if (yamlGame.score2 != null) gameData['scoreTeam2'] = yamlGame.score2;
          if (yamlGame.date != null) gameData['date'] = new Date(yamlGame.date);
          if (Array.isArray(yamlGame.referees) && yamlGame.referees.length > 0) {
            gameData['referees'] = yamlGame.referees
              .map((referee) => referee.trim())
              .filter((referee) => referee.length > 0);
          }
          if (yamlGame.comment) {
            const trimmedComment = yamlGame.comment.trim();
            if (trimmedComment.length > 0) {
              gameData['comment'] = trimmedComment;
            }
          }
          const scoreHistory = this.parseGameScoreHistory(yamlGame.scoreHistory);
          if (scoreHistory.length > 0) {
            gameData['scoreHistory'] = scoreHistory;
          }
          await runInInjectionContext(this.environmentInjector, async () => {
            console.debug(`[Firestore] setDoc: game (batch import)`);
            await setDoc(gameDocRef, gameData);
          });
        }
      }

      for (const yamlPlayoff of yamlSerie.playoffs ?? []) {
        const orderedTeamRefs = (yamlPlayoff.orderedTeams ?? [])
          .map((id) => teamIdMap.get(id))
          .filter((ref): ref is DocumentReference => ref != null);

        const playoffDocRef = doc(collection(serieDocRef, 'playoffs'));
        await runInInjectionContext(this.environmentInjector, async () => {
          console.debug(`[Firestore] setDoc: playoff (batch import)`);
          await setDoc(playoffDocRef, {
            name: yamlPlayoff.name,
            size: yamlPlayoff.size,
            orderedTeamRefs,
            hiddenFromVisitors: yamlPlayoff.hiddenFromVisitors === true,
          });
        });

        for (const yamlGame of yamlPlayoff.games ?? []) {
          const gameDocRef = doc(collection(playoffDocRef, 'games'));
          const gameData: Record<string, unknown> = {
            roundSize: yamlGame.roundSize,
            matchNumber: yamlGame.matchNumber,
            name: `${getPlayoffRoundKey(yamlGame.roundSize)} ${yamlGame.matchNumber}`,
            isBye: yamlGame.isBye === true,
            hiddenFromVisitors: yamlPlayoff.hiddenFromVisitors === true,
          };

          const refTeam1 = yamlGame.team1 ? teamIdMap.get(yamlGame.team1) : undefined;
          const refTeam2 = yamlGame.team2 ? teamIdMap.get(yamlGame.team2) : undefined;
          if (refTeam1) gameData['refTeam1'] = refTeam1;
          if (refTeam2) gameData['refTeam2'] = refTeam2;
          if (yamlGame.score1 != null) gameData['scoreTeam1'] = yamlGame.score1;
          if (yamlGame.score2 != null) gameData['scoreTeam2'] = yamlGame.score2;
          if (yamlGame.date != null) gameData['date'] = new Date(yamlGame.date);
          if (Array.isArray(yamlGame.referees) && yamlGame.referees.length > 0) {
            gameData['referees'] = yamlGame.referees
              .map((referee) => referee.trim())
              .filter((referee) => referee.length > 0);
          }
          if (yamlGame.comment) {
            const trimmedComment = yamlGame.comment.trim();
            if (trimmedComment.length > 0) {
              gameData['comment'] = trimmedComment;
            }
          }
          const scoreHistory = this.parseGameScoreHistory(yamlGame.scoreHistory);
          if (scoreHistory.length > 0) {
            gameData['scoreHistory'] = scoreHistory;
          }

          await runInInjectionContext(this.environmentInjector, async () => {
            console.debug(`[Firestore] setDoc: playoff game (batch import)`);
            await setDoc(gameDocRef, gameData);
          });
        }
      }
    }

    // Import time slots
    if (Array.isArray(data.timeSlots) && data.timeSlots.length > 0) {
      console.debug(`[Firestore] importTournamentData: creating timeSlots`);
      await Promise.all(
        data.timeSlots.map(async (isoDate) => {
          const date = new Date(isoDate);
          if (isNaN(date.getTime())) return;
          const slotDocRef = doc(collection(tournamentRef, 'timeSlots'));
          await runInInjectionContext(this.environmentInjector, async () => {
            console.debug(`[Firestore] setDoc: timeSlot (batch import)`);
            await setDoc(slotDocRef, { date });
          });
        }),
      );
    }
  }

  watchTimeSlots(tournamentRef: DocumentReference): Observable<TimeSlot[]> {
    console.debug(`[Firestore] watchTimeSlots: ${tournamentRef.path}`);
    if (!this.firestore) {
      return of([]);
    }
    return collectionSnapshots(collection(tournamentRef, 'timeSlots')).pipe(
      map((snapshots) =>
        snapshots
          .map((snap) => {
            const data = snap.data() as { date?: unknown };
            const date = this.parseFirestoreDate(data.date);
            if (!date) return null;
            return { ref: snap.ref, date } as TimeSlot;
          })
          .filter((ts): ts is TimeSlot => ts !== null)
          .sort((a, b) => a.date.getTime() - b.date.getTime()),
      ),
    );
  }

  async addTimeSlot(tournamentRef: DocumentReference, date: Date): Promise<DocumentReference> {
    console.debug(`[Firestore] addTimeSlot: ${date.toISOString()}`);
    const slotDocRef = doc(collection(tournamentRef, 'timeSlots'));
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] setDoc: timeSlot`);
      await setDoc(slotDocRef, { date });
    });
    return slotDocRef;
  }

  async deleteTimeSlot(timeSlotRef: DocumentReference): Promise<void> {
    console.debug(`[Firestore] deleteTimeSlot`);
    await runInInjectionContext(this.environmentInjector, async () => {
      console.debug(`[Firestore] deleteDoc: timeSlot`);
      await deleteDoc(timeSlotRef);
    });
  }

  parseFirestoreDate(value: unknown): Date | undefined {
    if (!value) return undefined;
    if (typeof (value as { toDate?: unknown }).toDate === 'function') {
      return (value as { toDate: () => Date }).toDate();
    }
    const date = new Date(value as string | Date);
    return isNaN(date.getTime()) ? undefined : date;
  }

  parseGameScoreHistory(value: unknown): GameScoreHistoryEntry[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((entry): GameScoreHistoryEntry | null => {
        if (!entry || typeof entry !== 'object') {
          return null;
        }

        const record = entry as Record<string, unknown>;
        const changedAt = this.parseFirestoreDate(record['changedAt']);
        if (!changedAt) {
          return null;
        }

        const rawChanges = Array.isArray(record['changes']) ? record['changes'] : [];
        const changes = rawChanges
          .map((change): GameScoreHistoryChange | null => {
            if (!change || typeof change !== 'object') {
              return null;
            }
            const changeRecord = change as Record<string, unknown>;
            const fieldValue = typeof changeRecord['field'] === 'string' ? changeRecord['field'] : '';
            return {
              field: this.isHistoryField(fieldValue) ? fieldValue : 'other',
              before: this.coerceHistoryPrimitive(changeRecord['before']),
              after: this.coerceHistoryPrimitive(changeRecord['after']),
            };
          })
          .filter((change): change is GameScoreHistoryChange => change !== null);

        if (changes.length === 0) {
          return null;
        }

        const changedBy = this.parseHistoryActor(record['changedBy']);
        return {
          changedAt,
          ...(changedBy ? { changedBy } : {}),
          changes,
        };
      })
      .filter((entry): entry is GameScoreHistoryEntry => entry !== null);
  }

  private buildGameHistoryChanges(
    previousData: Partial<Game>,
    gameData: Partial<Omit<Game, 'ref'>>,
  ): GameScoreHistoryChange[] {
    const trackedFields: Exclude<GameScoreHistoryChange['field'], 'other'>[] = [
      'refTeam1',
      'refTeam2',
      'scoreTeam1',
      'scoreTeam2',
      'date',
      'comment',
      'isBye',
      'referees',
    ];

    return trackedFields
      .map((field): GameScoreHistoryChange | null => {
        const before = this.normalizeHistoryValue(field, previousData[field]);
        const after = this.normalizeHistoryValue(field, gameData[field]);
        if (before === after) {
          return null;
        }
        return { field, before, after };
      })
      .filter((change): change is GameScoreHistoryChange => change !== null);
  }

  private normalizeHistoryValue(
    field: Exclude<GameScoreHistoryChange['field'], 'other'>,
    value: unknown,
  ): string | number | boolean | null {
    if (value == null) {
      return field === 'isBye' ? false : null;
    }

    if (field === 'refTeam1' || field === 'refTeam2') {
      const id = this.extractDocumentId(value);
      return id ?? null;
    }

    if (field === 'date') {
      const date = this.parseFirestoreDate(value);
      return date ? date.toISOString() : null;
    }

    if (field === 'referees') {
      if (!Array.isArray(value)) {
        return null;
      }
      const normalized = value
        .map((referee) => String(referee).trim())
        .filter((referee) => referee.length > 0)
        .join(', ');
      return normalized || null;
    }

    if (field === 'comment' && typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed || null;
    }

    if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') {
      return value;
    }

    return null;
  }

  private extractDocumentId(value: unknown): string | null {
    if (!value || typeof value !== 'object') {
      return null;
    }
    const id = (value as { id?: unknown }).id;
    return typeof id === 'string' ? id : null;
  }

  private parseHistoryActor(value: unknown): GameScoreHistoryActor | undefined {
    if (!value || typeof value !== 'object') {
      return undefined;
    }

    const actor = value as Record<string, unknown>;
    const username = typeof actor['username'] === 'string' ? actor['username'] : undefined;
    const email = typeof actor['email'] === 'string' ? actor['email'] : undefined;
    const role = typeof actor['role'] === 'string' ? actor['role'] : undefined;

    if (!username && !email && !role) {
      return undefined;
    }

    return { ...(username ? { username } : {}), ...(email ? { email } : {}), ...(role ? { role } : {}) };
  }

  private coerceHistoryPrimitive(value: unknown): string | number | boolean | null {
    if (value == null) {
      return null;
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }
    if (typeof value === 'object') {
      const id = this.extractDocumentId(value);
      if (id) {
        return id;
      }
    }
    return String(value);
  }

  private isHistoryField(field: string): field is GameScoreHistoryChange['field'] {
    return (
      field === 'refTeam1' ||
      field === 'refTeam2' ||
      field === 'scoreTeam1' ||
      field === 'scoreTeam2' ||
      field === 'date' ||
      field === 'comment' ||
      field === 'isBye' ||
      field === 'referees' ||
      field === 'other'
    );
  }
}

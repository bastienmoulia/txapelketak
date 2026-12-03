import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

if (getApps().length === 0) {
  initializeApp();
}

interface DeleteTournamentData {
  tournamentId: string;
  token: string;
  databaseId?: string;
}

export const deleteTournament = onCall<DeleteTournamentData>(
  { region: 'europe-west1' },
  async (request) => {
    const { tournamentId, token, databaseId } = request.data;

    // Validate input
    if (!tournamentId || typeof tournamentId !== 'string') {
      throw new HttpsError('invalid-argument', 'tournamentId is required and must be a string');
    }
    if (!token || typeof token !== 'string') {
      throw new HttpsError('invalid-argument', 'token is required and must be a string');
    }

    // Get the correct Firestore database instance
    const db = databaseId ? getFirestore(databaseId) : getFirestore();

    // Get tournament document
    const tournamentRef = db.collection('tournaments').doc(tournamentId);
    const tournamentSnap = await tournamentRef.get();

    if (!tournamentSnap.exists) {
      throw new HttpsError('not-found', 'Tournament not found');
    }

    // Verify that the token belongs to an admin user for this tournament
    const userSnap = await tournamentRef.collection('users').doc(token).get();

    if (!userSnap.exists || userSnap.get('role') !== 'admin') {
      throw new HttpsError(
        'permission-denied',
        'You do not have permission to delete this tournament',
      );
    }

    // Cascading deletion of the tournament and all its subcollections
    // (users, sessions, teams, series, poules, playoffs, games, time slots)
    await db.recursiveDelete(tournamentRef);

    return { success: true };
  },
);

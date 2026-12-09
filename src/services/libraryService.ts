import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { BookDraftInput, BookEntry, UserProfile } from '../types';

function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  const num = typeof value === 'number' ? Math.round(value) : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizeGenres(genres: unknown): string[] {
  if (!Array.isArray(genres)) return [];
  return genres
    .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
    .map((g) => g.trim().slice(0, 60))
    .slice(0, 8);
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

const inFlightProfiles = new Map<string, Promise<UserProfile>>();

export function ensureUserProfile(
  uid: string,
  displayName: string | null
): Promise<UserProfile> {
  const existingPromise = inFlightProfiles.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<UserProfile> => {
    const userRef = doc(db, 'users', uid);
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        return {
          uid,
          displayName: typeof data.displayName === 'string' ? data.displayName : displayName || 'Reader',
          readingGoal: clampInt(data.readingGoal, 1, 500, 24),
        };
      }

      const safeName = (displayName || 'Reader').trim().slice(0, 120) || 'Reader';
      await setDoc(userRef, {
        uid,
        displayName: safeName,
        readingGoal: 24,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { uid, displayName: safeName, readingGoal: 24 };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      inFlightProfiles.delete(uid);
    }
  })();

  inFlightProfiles.set(uid, run);
  return run;
}

export async function updateReadingGoal(uid: string, readingGoal: number): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      readingGoal: clampInt(readingGoal, 1, 500, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToBooks(
  uid: string,
  onBooks: (books: BookEntry[]) => void,
  onError: (error: Error) => void
): () => void {
  const path = `users/${uid}/books`;
  const booksQuery = query(
    collection(db, path),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(150)
  );

  return onSnapshot(
    booksQuery,
    (snapshot) => {
      const mapped: BookEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          title: String(d.title || 'Untitled'),
          author: String(d.author || 'Unknown Author'),
          status: d.status === 'read' ? 'read' : 'want_to_read',
          rating: clampInt(d.rating, 0, 5, 0),
          review: String(d.review || ''),
          favoriteQuote: String(d.favoriteQuote || ''),
          genres: sanitizeGenres(d.genres),
          publishedYear: clampInt(d.publishedYear, 0, 3000, 0),
          pageCount: clampInt(d.pageCount, 0, 10000, 0),
          coverUrl: String(d.coverUrl || ''),
          openLibraryKey: String(d.openLibraryKey || ''),
          dateFinished: String(d.dateFinished || ''),
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        };
      });
      onBooks(mapped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function addBookToLibrary(uid: string, input: BookDraftInput): Promise<string> {
  const colPath = `users/${uid}/books`;
  try {
    const newDocRef = doc(collection(db, colPath));
    const title = input.title.trim().slice(0, 300);
    const author = input.author.trim().slice(0, 200);
    if (!title || !author) {
      throw new Error('Title and author are required.');
    }

    await setDoc(newDocRef, {
      ownerId: uid,
      title,
      author,
      status: input.status === 'read' ? 'read' : 'want_to_read',
      rating: clampInt(input.rating ?? 0, 0, 5, 0),
      review: (input.review || '').trim().slice(0, 5000),
      favoriteQuote: (input.favoriteQuote || '').trim().slice(0, 1000),
      genres: sanitizeGenres(input.genres),
      publishedYear: clampInt(input.publishedYear ?? 0, 0, 3000, 0),
      pageCount: clampInt(input.pageCount ?? 0, 0, 10000, 0),
      coverUrl: (input.coverUrl || '').trim().slice(0, 500),
      openLibraryKey: (input.openLibraryKey || '').trim().slice(0, 120),
      dateFinished: (input.dateFinished || '').trim().slice(0, 30),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return newDocRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function updateBookEntry(
  uid: string,
  bookId: string,
  updates: Partial<Omit<BookDraftInput, 'openLibraryKey'>>
): Promise<void> {
  const path = `users/${uid}/books/${bookId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };

    if (typeof updates.title === 'string') {
      payload.title = updates.title.trim().slice(0, 300) || 'Untitled';
    }
    if (typeof updates.author === 'string') {
      payload.author = updates.author.trim().slice(0, 200) || 'Unknown Author';
    }
    if (updates.status === 'read' || updates.status === 'want_to_read') {
      payload.status = updates.status;
    }
    if (updates.rating !== undefined) {
      payload.rating = clampInt(updates.rating, 0, 5, 0);
    }
    if (typeof updates.review === 'string') {
      payload.review = updates.review.trim().slice(0, 5000);
    }
    if (typeof updates.favoriteQuote === 'string') {
      payload.favoriteQuote = updates.favoriteQuote.trim().slice(0, 1000);
    }
    if (updates.genres !== undefined) {
      payload.genres = sanitizeGenres(updates.genres);
    }
    if (updates.publishedYear !== undefined) {
      payload.publishedYear = clampInt(updates.publishedYear, 0, 3000, 0);
    }
    if (updates.pageCount !== undefined) {
      payload.pageCount = clampInt(updates.pageCount, 0, 10000, 0);
    }
    if (typeof updates.coverUrl === 'string') {
      payload.coverUrl = updates.coverUrl.trim().slice(0, 500);
    }
    if (typeof updates.dateFinished === 'string') {
      payload.dateFinished = updates.dateFinished.trim().slice(0, 30);
    }

    await updateDoc(doc(db, 'users', uid, 'books', bookId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookEntry(uid: string, bookId: string): Promise<void> {
  const path = `users/${uid}/books/${bookId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'books', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const STARTER_BOOKS: BookDraftInput[] = [
  {
    title: 'Piranesi',
    author: 'Susanna Clarke',
    status: 'read',
    rating: 5,
    review:
      'An unforgettable architectural labyrinth filled with quiet wonder, tides, and journals. The slow unfolding of memory feels luminous from start to finish.',
    favoriteQuote: 'The Beauty of the House is immeasurable; its Kindness infinite.',
    genres: ['Literary Fantasy', 'Mystery'],
    publishedYear: 2020,
    pageCount: 245,
    coverUrl: '/src/assets/images/cover_architectural_memoir_1796823778248.jpg',
    openLibraryKey: '/works/OL20839887W',
    dateFinished: '2026-09-14',
  },
  {
    title: 'Braiding Sweetgrass',
    author: 'Robin Wall Kimmerer',
    status: 'read',
    rating: 5,
    review:
      'Lyrical essays weaving botany, gratitude, and Indigenous ecological wisdom. Reads like a gentle conversation in a sunlit meadow.',
    favoriteQuote: 'Action on behalf of life transforms. Because the relationship between self and the world is reciprocal.',
    genres: ['Nature Writing', 'Essays', 'Memoir'],
    publishedYear: 2013,
    pageCount: 391,
    coverUrl: '/src/assets/images/cover_botanical_letters_1796823775885.jpg',
    openLibraryKey: '/works/OL17352627W',
    dateFinished: '2026-10-08',
  },
  {
    title: 'The Remains of the Day',
    author: 'Kazuo Ishiguro',
    status: 'read',
    rating: 4,
    review:
      'Masterclass in restrained prose and unspoken regret. Stevens is maddening and deeply human all at once.',
    favoriteQuote: 'What is the point of worrying oneself too much about what one could or could not have done to control the course one’s life took?',
    genres: ['Literary Fiction', 'Historical Fiction'],
    publishedYear: 1989,
    pageCount: 258,
    coverUrl: '/src/assets/images/cover_nocturne_prose_1796823777646.jpg',
    openLibraryKey: '/works/OL59029W',
    dateFinished: '2026-11-02',
  },
  {
    title: 'Invisible Cities',
    author: 'Italo Calvino',
    status: 'want_to_read',
    rating: 0,
    review: '',
    favoriteQuote: '',
    genres: ['Literary Fiction', 'Magical Realism'],
    publishedYear: 1972,
    pageCount: 165,
    coverUrl: '',
    openLibraryKey: '/works/OL15858W',
    dateFinished: '',
  },
  {
    title: 'The Shadow of the Wind',
    author: 'Carlos Ruiz Zafón',
    status: 'want_to_read',
    rating: 0,
    review: '',
    favoriteQuote: '',
    genres: ['Historical Mystery', 'Gothic Fiction'],
    publishedYear: 2001,
    pageCount: 487,
    coverUrl: '',
    openLibraryKey: '/works/OL1963315W',
    dateFinished: '',
  },
];

export async function seedStarterBooks(uid: string): Promise<void> {
  const colPath = `users/${uid}/books`;
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_BOOKS) {
      const ref = doc(collection(db, colPath));
      batch.set(ref, {
        ownerId: uid,
        title: item.title,
        author: item.author,
        status: item.status,
        rating: item.rating ?? 0,
        review: item.review ?? '',
        favoriteQuote: item.favoriteQuote ?? '',
        genres: item.genres ?? [],
        publishedYear: item.publishedYear ?? 0,
        pageCount: item.pageCount ?? 0,
        coverUrl: item.coverUrl ?? '',
        openLibraryKey: item.openLibraryKey ?? '',
        dateFinished: item.dateFinished ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

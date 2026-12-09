import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { BookOpen, Check, Edit3, Plus, Sparkles } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  addBookToLibrary,
  deleteBookEntry,
  ensureUserProfile,
  seedStarterBooks,
  subscribeToBooks,
  updateBookEntry,
  updateReadingGoal,
} from './services/libraryService';
import type { BookDraftInput, BookEntry, ShelfStatus, UserProfile } from './types';
import { AddBookModal } from './components/AddBookModal';
import { BookCover } from './components/BookCover';
import { BookDetailModal } from './components/BookDetailModal';
import { RecommendationsSection } from './components/RecommendationsSection';
import { SearchSection } from './components/SearchSection';
import { StarRating } from './components/StarRating';

type ShelfFilter = 'all' | ShelfStatus;
type SortOption = 'recent' | 'rating' | 'title';
type AppView = 'home' | 'shelves' | 'discover' | 'recommendations';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [books, setBooks] = useState<BookEntry[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [authError, setAuthError] = useState('');
  const [libraryError, setLibraryError] = useState('');
  const [toast, setToast] = useState('');

  const [activeView, setActiveView] = useState<AppView>('home');
  const [shelfFilter, setShelfFilter] = useState<ShelfFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [librarySearch, setLibrarySearch] = useState('');
  const [selectedBook, setSelectedBook] = useState<BookEntry | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('24');

  const [heroImgFailed, setHeroImgFailed] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError('');

      if (!nextUser) {
        setProfile(null);
        setBooks([]);
        setLoadingBooks(false);
        return;
      }

      setLoadingBooks(true);
      try {
        const userProfile = await ensureUserProfile(nextUser.uid, nextUser.displayName);
        setProfile(userProfile);
        setGoalInput(String(userProfile.readingGoal));
      } catch (err) {
        setLibraryError(err instanceof Error ? err.message : 'Unable to load your reader profile.');
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingBooks(true);
    setLibraryError('');

    const unsubscribe = subscribeToBooks(
      user.uid,
      (loadedBooks) => {
        setBooks(loadedBooks);
        setLoadingBooks(false);
      },
      (err) => {
        setLibraryError(err.message);
        setLoadingBooks(false);
      }
    );

    return unsubscribe;
  }, [authReady, user]);

  async function handleSignIn(): Promise<User | null> {
    setAuthError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        try {
          await ensureUserProfile(result.user.uid, result.user.displayName);
        } catch (profileErr) {
          console.error('Profile setup error:', profileErr);
        }
        showToast(`Welcome, ${result.user.displayName || 'Reader'}.`);
      }
      return result.user;
    } catch (err) {
      console.error('Google sign-in error:', err);
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const message = err instanceof Error ? err.message : String(err);

      if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
        setAuthError(
          'Your browser blocked the Google sign-in window. Please allow pop-ups for this site and try again.'
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setAuthError('The Google sign-in window was closed before finishing. Please try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `This domain (${window.location.hostname}) is not yet authorized in Firebase Authentication.`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while connecting to Google sign-in. Please check your connection.');
      } else {
        setAuthError(
          `Could not complete Google sign-in${code ? ` (${code})` : ''}. Please try again.`
        );
      }
      return null;
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    showToast('Signed out of your reading room.');
  }

  async function requireSignedInUser(): Promise<User | null> {
    if (user) return user;
    const signedIn = await handleSignIn();
    return signedIn;
  }

  async function handleSaveBook(draft: BookDraftInput) {
    const activeUser = await requireSignedInUser();
    if (!activeUser) return;

    await addBookToLibrary(activeUser.uid, draft);
    showToast(
      draft.status === 'read'
        ? `Added "${draft.title}" to Have Read.`
        : `Saved "${draft.title}" to Want to Read.`
    );
  }

  async function handleUpdateBook(
    bookId: string,
    updates: Parameters<typeof updateBookEntry>[2]
  ) {
    if (!user) return;
    await updateBookEntry(user.uid, bookId, updates);
    showToast('Saved your reading notes.');
  }

  async function handleDeleteBook(bookId: string) {
    if (!user) return;
    await deleteBookEntry(user.uid, bookId);
    showToast('Removed book from your library.');
  }

  async function handleQuickRate(book: BookEntry, newRating: number) {
    if (!user) return;
    await updateBookEntry(user.uid, book.id, { rating: newRating });
    showToast(newRating > 0 ? `Rated "${book.title}" ${newRating} out of 5.` : 'Cleared rating.');
  }

  async function handleMarkFinished(book: BookEntry) {
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    await updateBookEntry(user.uid, book.id, {
      status: 'read',
      dateFinished: book.dateFinished || today,
    });
    setSelectedBook({
      ...book,
      status: 'read',
      dateFinished: book.dateFinished || today,
    });
    showToast(`Moved "${book.title}" to Have Read — add your rating and review!`);
  }

  async function handleSeedStarter() {
    if (!user) return;
    setSeeding(true);
    try {
      await seedStarterBooks(user.uid);
      showToast('Added 5 starter books to your shelves.');
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : 'Unable to add starter books.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !profile) return;
    const parsed = Math.max(1, Math.min(500, Math.round(Number(goalInput) || 24)));
    await updateReadingGoal(user.uid, parsed);
    setProfile({ ...profile, readingGoal: parsed });
    setGoalInput(String(parsed));
    setEditingGoal(false);
    showToast(`Annual reading goal updated to ${parsed} books.`);
  }

  const readBooks = useMemo(() => books.filter((b) => b.status === 'read'), [books]);
  const wantBooks = useMemo(() => books.filter((b) => b.status === 'want_to_read'), [books]);

  const averageRating = useMemo(() => {
    const rated = readBooks.filter((b) => b.rating > 0);
    if (rated.length === 0) return '—';
    const sum = rated.reduce((acc, b) => acc + b.rating, 0);
    return (sum / rated.length).toFixed(1);
  }, [readBooks]);

  const filteredBooks = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    const list = books.filter((b) => {
      if (shelfFilter !== 'all' && b.status !== shelfFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.genres.some((g) => g.toLowerCase().includes(q)) ||
        b.review.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rating') {
        return b.rating - a.rating || b.updatedAtMs - a.updatedAtMs;
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return b.updatedAtMs - a.updatedAtMs;
    });
  }, [books, shelfFilter, sortBy, librarySearch]);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F6EFE7] text-[#231A16] flex flex-col relative isolate">
      {/* Low-brightness full-page bookshelf background */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      >
        <img
          src="/assets/aistudio/download__12__3880aa4e.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover brightness-[0.52] opacity-[0.26]"
        />
      </div>

      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#F6EFE7]/90 backdrop-blur-xs border-b border-[#DFD1C1]">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setActiveView('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-2xl sm:text-3xl font-serif font-semibold tracking-tight text-[#231A16] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Livre
          </button>

          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7 text-base font-medium text-[#4B3D35]">
            <button
              type="button"
              onClick={() => {
                setActiveView('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[#8B4A32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'home' ? 'text-[#8B4A32] underline underline-offset-4' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('shelves');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[#8B4A32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'shelves' ? 'text-[#8B4A32] underline underline-offset-4' : ''
              }`}
            >
              My Shelves
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('discover');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[#8B4A32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'discover' ? 'text-[#8B4A32] underline underline-offset-4' : ''
              }`}
            >
              Find Books
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('recommendations');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[#8B4A32] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'recommendations' ? 'text-[#8B4A32] underline underline-offset-4' : ''
              }`}
            >
              Recommendations
            </button>
          </nav>

          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="px-5 py-2.5 rounded-xl bg-[#EDE2D5] text-[#231A16] text-base font-medium hover:bg-[#DFD1C1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-5 py-2.5 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-semibold hover:bg-[#733B27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 px-6 py-4 rounded-xl bg-[#231A16] text-[#FBF7F2] text-base font-medium shadow-lg border border-[#4B3D35] sm:max-w-md"
        >
          {toast}
        </div>
      )}

      <main id="top" className="flex-1 relative z-10 w-full min-w-0">
        {/* Mobile Navigation Strip */}
        <div className="md:hidden border-b border-[#DFD1C1] bg-[#FBF7F2]/95 px-4 py-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-base font-medium text-[#4B3D35]">
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className={`whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'home' ? 'text-[#8B4A32] underline underline-offset-4' : ''
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('shelves');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'shelves' ? 'text-[#8B4A32] underline underline-offset-4' : ''
            }`}
          >
            My Shelves
          </button>
          <button
            type="button"
            onClick={() => setActiveView('discover')}
            className={`whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'discover' ? 'text-[#8B4A32] underline underline-offset-4' : ''
            }`}
          >
            Find Books
          </button>
          <button
            type="button"
            onClick={() => setActiveView('recommendations')}
            className={`whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'recommendations' ? 'text-[#8B4A32] underline underline-offset-4' : ''
            }`}
          >
            Recommendations
          </button>
        </div>

        {authError && (
          <div className="max-w-6xl mx-auto px-6 sm:px-10 pt-6">
            <div className="p-5 rounded-xl bg-[#F4E3DC] border border-[#D4A798] text-[#6E2D1A] text-lg">
              {authError}
            </div>
          </div>
        )}

        {activeView === 'home' && (
            <section className="py-12 sm:py-16 lg:py-20">
              <div className="max-w-6xl mx-auto px-6 sm:px-10 space-y-12">

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                  <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                    <p className="text-base font-medium text-[#8B4A32]">
                      Personal Reading Archive
                    </p>
                    <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-serif font-medium text-[#231A16] leading-[1.12] tracking-tight">
                      Every chapter remembered, every next book found.
                    </h1>
                    <p className="text-lg sm:text-xl text-[#4B3D35] leading-relaxed max-w-xl">
                      Keep a quiet record of books you have read and titles waiting on your nightstand—complete with ratings, written reflections, and notes you can return to anytime.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      {user ? (
                        <button
                          type="button"
                          onClick={() => setAddModalOpen(true)}
                          className="inline-flex items-center gap-2.5 px-7 py-4 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-lg font-semibold hover:bg-[#733B27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus size={22} />
                          Log a Book
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSignIn()}
                          className="inline-flex items-center gap-2.5 px-7 py-4 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-lg font-semibold hover:bg-[#733B27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <BookOpen size={22} />
                          Sign In with Google
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveView('shelves');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-2.5 px-6 py-4 rounded-xl border border-[#CBBAA6] bg-[#FBF7F2] text-[#231A16] text-lg font-medium hover:bg-[#EDE2D5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BookOpen size={20} />
                        Open My Shelves
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-5 flex justify-center w-full min-w-0">
                    <div className="w-full max-w-[330px] sm:max-w-[360px] rounded-2xl overflow-hidden border border-[#DFD1C1] bg-[#EDE2D5] shadow-sm">
                      {!heroImgFailed ? (
                        <img
                          src="/assets/aistudio/download__11__0c35d7a9.jpg"
                          alt="Tall stack of classic and contemporary books including Jane Eyre, Anna Karenina, 1984, Crime and Punishment, Pride and Prejudice, and The Kite Runner"
                          referrerPolicy="no-referrer"
                          className="w-full h-auto max-h-[540px] object-contain block"
                          onError={() => setHeroImgFailed(true)}
                        />
                      ) : (
                        <div className="w-full h-96 flex flex-col items-center justify-center p-10 text-center space-y-3">
                          <BookOpen size={44} className="text-[#8B4A32]" />
                          <p className="font-serif text-2xl text-[#231A16]">A Quiet Place for Books</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

            {/* Four-Column Reading Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#DFD1C1] bg-[#FBF7F2]/94 rounded-2xl overflow-hidden">
              <div className="p-5 sm:p-7 space-y-1 min-w-0 border-b border-r lg:border-b-0 border-[#DFD1C1]">
                <p className="text-base text-[#6B5B50]">Books Read</p>
                <p className="text-3xl sm:text-4xl font-serif font-medium text-[#231A16] tabular-nums">
                  {user ? readBooks.length : '—'}
                </p>
              </div>
              <div className="p-5 sm:p-7 space-y-1 min-w-0 border-b lg:border-b-0 lg:border-r border-[#DFD1C1]">
                <p className="text-base text-[#6B5B50]">Want to Read</p>
                <p className="text-3xl sm:text-4xl font-serif font-medium text-[#231A16] tabular-nums">
                  {user ? wantBooks.length : '—'}
                </p>
              </div>
              <div className="p-5 sm:p-7 space-y-1 min-w-0 border-r border-[#DFD1C1]">
                <p className="text-base text-[#6B5B50]">Average Rating</p>
                <p className="text-3xl sm:text-4xl font-serif font-medium text-[#231A16] tabular-nums">
                  {user ? `${averageRating} / 5` : '—'}
                </p>
              </div>
              <div className="p-5 sm:p-7 space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-base text-[#6B5B50]">Annual Goal</p>
                  {user && profile && !editingGoal && (
                    <button
                      type="button"
                      onClick={() => setEditingGoal(true)}
                      className="text-sm font-medium text-[#8B4A32] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                </div>
                {user && profile && editingGoal ? (
                  <form onSubmit={handleSaveGoal} className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={goalInput}
                      onChange={(e) => setGoalInput(e.target.value)}
                      aria-label="Annual reading goal"
                      className="w-20 px-3 py-1.5 rounded-lg bg-[#F6EFE7] border border-[#D8C8B6] text-lg tabular-nums"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-[#8B4A32] text-[#FBF7F2] text-sm font-medium cursor-pointer"
                    >
                      Save
                    </button>
                  </form>
                ) : (
                  <p className="text-3xl sm:text-4xl font-serif font-medium text-[#231A16] tabular-nums">
                    {user && profile ? `${readBooks.length} / ${profile.readingGoal}` : '—'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
        )}

        {/* Personal Shelves Page */}
        {activeView === 'shelves' && (
        <section id="shelves" className="py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-6 sm:px-10 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2.5">
                <p className="text-base font-medium text-[#8B4A32]">
                  {user && profile ? `${profile.displayName}'s Library` : 'Your Personal Library'}
                </p>
                <h2 className="text-3xl sm:text-4xl font-serif font-medium text-[#231A16]">
                  Reading Shelves & Reviews
                </h2>
              </div>

              {user && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-semibold hover:bg-[#733B27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus size={20} />
                    Add Book
                  </button>
                </div>
              )}
            </div>

            {libraryError && (
              <div className="p-5 rounded-xl bg-[#F4E3DC] border border-[#D4A798] text-[#6E2D1A] text-lg">
                {libraryError}
              </div>
            )}

            {!authReady && (
              <div className="p-10 rounded-2xl bg-[#FBF7F2] border border-[#DFD1C1] text-center text-lg text-[#5A4A40]">
                Opening your reading room...
              </div>
            )}

            {authReady && !user && (
              <div className="p-6 sm:p-12 rounded-2xl bg-[#FBF7F2]/94 border border-[#DFD1C1] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <h3 className="text-2xl sm:text-3xl font-serif font-medium text-[#231A16]">
                    Sign in to keep your shelves, ratings, and written reviews
                  </h3>
                  <p className="text-lg text-[#4B3D35] leading-relaxed">
                    Your finished books, future reading list, star ratings, and personal notes stay synced across sessions. You can also search Open Library titles and preview recommendations below right away.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => void handleSignIn()}
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-lg font-semibold hover:bg-[#733B27] transition-colors cursor-pointer"
                    >
                      <BookOpen size={20} />
                      Sign In with Google
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-4 flex justify-center gap-4">
                  <BookCover
                    title="Piranesi"
                    author="Susanna Clarke"
                    coverUrl="/src/assets/images/cover_architectural_memoir_1796823778248.jpg"
                    size="md"
                  />
                  <BookCover
                    title="Braiding Sweetgrass"
                    author="Robin Wall Kimmerer"
                    coverUrl="/src/assets/images/cover_botanical_letters_1796823775885.jpg"
                    size="md"
                  />
                </div>
              </div>
            )}

            {authReady && user && loadingBooks && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="p-7 rounded-2xl bg-[#FBF7F2] border border-[#DFD1C1] flex gap-6 animate-pulse"
                  >
                    <div className="w-32 aspect-[3/4] rounded-md bg-[#E7DACB]" />
                    <div className="flex-1 space-y-3 py-2">
                      <div className="h-5 w-1/3 rounded bg-[#EDE2D5]" />
                      <div className="h-7 w-3/4 rounded bg-[#E7DACB]" />
                      <div className="h-5 w-1/2 rounded bg-[#EDE2D5]" />
                      <div className="h-16 w-full rounded bg-[#EDE2D5]" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {authReady && user && !loadingBooks && books.length === 0 && (
              <div className="p-8 sm:p-12 rounded-2xl bg-[#FBF7F2] border border-[#DFD1C1] text-center space-y-6">
                <div className="max-w-xl mx-auto space-y-3">
                  <h3 className="text-2xl sm:text-3xl font-serif font-medium text-[#231A16]">
                    Your reading shelves are empty
                  </h3>
                  <p className="text-lg text-[#4B3D35] leading-relaxed">
                    Start by searching for titles below, logging a book manually, or loading five curated books to explore ratings, reviews, and recommendations right away.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => void handleSeedStarter()}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-semibold hover:bg-[#733B27] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Sparkles size={19} />
                    {seeding ? 'Adding Starter Books...' : 'Load 5 Starter Books'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="px-6 py-3.5 rounded-xl bg-[#EDE2D5] text-[#231A16] text-base font-medium hover:bg-[#E1D1BF] transition-colors cursor-pointer"
                  >
                    Add Your First Book
                  </button>
                </div>
              </div>
            )}

            {authReady && user && !loadingBooks && books.length > 0 && (
              <div className="space-y-8">
                {/* Filter & Sort Toolbar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
                  <div className="flex flex-wrap sm:inline-flex p-1.5 rounded-xl bg-[#EDE2D5]/95 border border-[#DFD1C1] gap-1 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setShelfFilter('all')}
                      className={`px-4 py-2.5 rounded-lg text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                        shelfFilter === 'all'
                          ? 'bg-[#FBF7F2] text-[#231A16] shadow-xs'
                          : 'text-[#5A4A40] hover:text-[#231A16]'
                      }`}
                    >
                      All Books ({books.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setShelfFilter('read')}
                      className={`px-4 py-2.5 rounded-lg text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                        shelfFilter === 'read'
                          ? 'bg-[#8B4A32] text-[#FBF7F2] shadow-xs'
                          : 'text-[#5A4A40] hover:text-[#231A16]'
                      }`}
                    >
                      Have Read ({readBooks.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setShelfFilter('want_to_read')}
                      className={`px-4 py-2.5 rounded-lg text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                        shelfFilter === 'want_to_read'
                          ? 'bg-[#FBF7F2] text-[#231A16] shadow-xs'
                          : 'text-[#5A4A40] hover:text-[#231A16]'
                      }`}
                    >
                      Want to Read ({wantBooks.length})
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    <input
                      type="search"
                      value={librarySearch}
                      onChange={(e) => setLibrarySearch(e.target.value)}
                      placeholder="Filter your shelves..."
                      aria-label="Filter books in your library"
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#FBF7F2]/94 border border-[#D8C8B6] text-base text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
                    />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      aria-label="Sort library books"
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#FBF7F2]/94 border border-[#D8C8B6] text-base text-[#231A16] focus:outline-2 focus:outline-[#8B4A32] cursor-pointer"
                    >
                      <option value="recent">Recently Updated</option>
                      <option value="rating">Highest Rated</option>
                      <option value="title">Title A–Z</option>
                    </select>
                  </div>
                </div>

                {filteredBooks.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#FBF7F2] border border-[#DFD1C1] text-center space-y-3">
                    <p className="text-xl font-serif text-[#231A16]">No books match that filter</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLibrarySearch('');
                        setShelfFilter('all');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#EDE2D5] text-base font-medium text-[#231A16] hover:bg-[#E1D1BF] cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {filteredBooks.map((book) => {
                      const metadataParts = [
                        book.status === 'read' ? 'Have Read' : 'Want to Read',
                        book.dateFinished ? `Finished ${book.dateFinished}` : null,
                        book.publishedYear > 0 ? String(book.publishedYear) : null,
                        book.pageCount > 0 ? `${book.pageCount} pages` : null,
                      ].filter(Boolean);

                      return (
                        <article
                          key={book.id}
                          className="p-6 sm:p-7 rounded-2xl bg-[#FBF7F2]/94 border border-[#DFD1C1] flex flex-col sm:flex-row gap-6 items-start"
                        >
                          <BookCover
                            title={book.title}
                            author={book.author}
                            coverUrl={book.coverUrl}
                            size="md"
                          />

                          <div className="flex-1 min-w-0 space-y-3 w-full">
                            <div className="space-y-1">
                              <p className="text-base font-medium text-[#8B4A32] tabular-nums">
                                {metadataParts.join(' · ')}
                              </p>
                              <h3 className="text-2xl font-serif font-medium text-[#231A16] leading-snug">
                                {book.title}
                              </h3>
                              <p className="text-lg text-[#4B3D35]">{book.author}</p>
                              {book.genres.length > 0 && (
                                <p className="text-base text-[#6B5B50]">
                                  {book.genres.join(' · ')}
                                </p>
                              )}
                            </div>

                            {book.status === 'read' && (
                              <div className="pt-0.5">
                                <StarRating
                                  value={book.rating}
                                  onChange={(next) => void handleQuickRate(book, next)}
                                  size="md"
                                />
                              </div>
                            )}

                            {book.review && (
                              <p className="text-lg text-[#3C3029] leading-relaxed line-clamp-3">
                                {book.review}
                              </p>
                            )}

                            {book.favoriteQuote && (
                              <p className="text-base font-serif italic text-[#5A4A40] line-clamp-2 pt-1 border-t border-[#EAE0D4]">
                                “{book.favoriteQuote}”
                              </p>
                            )}

                            <div className="pt-2 flex flex-wrap items-center gap-3">
                              <button
                                type="button"
                                onClick={() => setSelectedBook(book)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EDE2D5] text-[#231A16] text-base font-medium hover:bg-[#E1D1BF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Edit3 size={17} />
                                {book.review || book.status === 'read'
                                  ? 'Edit Rating & Review'
                                  : 'Add Notes & Details'}
                              </button>

                              {book.status === 'want_to_read' && (
                                <button
                                  type="button"
                                  onClick={() => void handleMarkFinished(book)}
                                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-medium hover:bg-[#733B27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Check size={17} />
                                  Mark as Read
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
        )}

        {activeView === 'discover' && (
          <SearchSection
            existingBooks={books}
            onSaveBook={handleSaveBook}
            onOpenManualAdd={async () => {
              const active = await requireSignedInUser();
              if (active) setAddModalOpen(true);
            }}
          />
        )}

        {activeView === 'recommendations' && (
          <RecommendationsSection books={books} onSaveBook={handleSaveBook} />
        )}
      </main>

      <footer className="relative z-10 border-t border-[#DFD1C1] py-8 bg-[#F2E9DF]/88">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-base text-[#5A4A40]">
          <p className="font-serif text-lg text-[#231A16]">Livre — Personal Reading Library</p>
          <p>Your reading shelves, ratings, and personal reviews</p>
        </div>
      </footer>

      <BookDetailModal
        book={selectedBook}
        onClose={() => setSelectedBook(null)}
        onSave={handleUpdateBook}
        onDelete={handleDeleteBook}
      />

      <AddBookModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleSaveBook}
      />
    </div>
  );
}

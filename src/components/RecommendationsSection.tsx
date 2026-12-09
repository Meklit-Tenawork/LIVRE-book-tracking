import { useState } from 'react';
import { BookmarkPlus, Check, Compass, Loader2 } from 'lucide-react';
import type { BookDraftInput, BookEntry, BookRecommendation, ShelfStatus } from '../types';
import { BookCover } from './BookCover';

interface RecommendationsSectionProps {
  books: BookEntry[];
  onSaveBook: (draft: BookDraftInput) => Promise<void>;
}

const MOOD_PROMPTS = [
  'Quiet, atmospheric fiction with lyrical prose',
  'Page-turning literary mystery in a memorable setting',
  'Thoughtful essays on nature, art, or memory',
  'Sweeping historical fiction with unforgettable characters',
];

export function RecommendationsSection({
  books,
  onSaveBook,
}: RecommendationsSectionProps) {
  const [mood, setMood] = useState('');
  const [recommendations, setRecommendations] = useState<BookRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const readBooks = books.filter((b) => b.status === 'read');
  const wantBooks = books.filter((b) => b.status === 'want_to_read');

  async function generateRecommendations(customMood?: string) {
    const activeMood = (customMood !== undefined ? customMood : mood).trim();
    if (readBooks.length === 0 && !activeMood) {
      setError(
        'Log at least one book you have read—or type a reading mood below—to tailor your recommendations.'
      );
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          readBooks: readBooks.map((b) => ({
            title: b.title,
            author: b.author,
            rating: b.rating,
            review: b.review,
            genres: b.genres,
          })),
          wantToReadTitles: wantBooks.map((b) => b.title),
          mood: activeMood,
        }),
      });

      const payload = (await response.json()) as {
        recommendations?: BookRecommendation[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Could not generate recommendations.');
      }

      setRecommendations(Array.isArray(payload.recommendations) ? payload.recommendations : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate recommendations right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  function getLibraryStatus(rec: BookRecommendation): ShelfStatus | null {
    const match = books.find(
      (b) => b.title.toLowerCase().trim() === rec.title.toLowerCase().trim()
    );
    return match ? match.status : null;
  }

  async function handleSaveRec(rec: BookRecommendation, status: ShelfStatus) {
    setSavingKey(`${rec.title}-${status}`);
    try {
      await onSaveBook({
        title: rec.title,
        author: rec.author,
        status,
        rating: 0,
        review: '',
        favoriteQuote: '',
        genres: rec.genres,
        publishedYear: rec.publishedYear || 0,
        pageCount: rec.pageCount || 0,
        coverUrl: '',
        openLibraryKey: '',
        dateFinished: status === 'read' ? new Date().toISOString().slice(0, 10) : '',
      });
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <section id="recommendations" className="py-12 sm:py-16">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-base font-medium text-[#8B4A32]">Curated From Your History</p>
            <h2 className="text-3xl sm:text-4xl font-serif font-medium text-[#231A16]">
              Personal Recommendation Engine
            </h2>
            <p className="text-lg text-[#4B3D35] leading-relaxed">
              {readBooks.length > 0
                ? `Draws from your ${readBooks.length} finished book${readBooks.length === 1 ? '' : 's'}, star ratings, and written reflections to suggest five next reads.`
                : 'Share what you feel like reading—or sign in and log books you have read—for tailored literary picks.'}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 rounded-2xl bg-[#FBF7F2]/94 border border-[#DFD1C1] space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void generateRecommendations();
            }}
            className="flex flex-col sm:flex-row gap-3.5"
          >
            <input
              type="text"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              placeholder="Optional mood or direction (e.g. slow-burn mystery, autumn setting, translated fiction...)"
              aria-label="Optional reading mood or direction"
              className="flex-1 px-4 py-4 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-7 py-4 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-lg font-semibold hover:bg-[#733B27] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-2.5"
            >
              {loading ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Curating Reads...
                </>
              ) : (
                <>
                  <Compass size={20} />
                  Recommend 5 Books
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-base text-[#6B5B50]">Mood ideas:</span>
            {MOOD_PROMPTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setMood(preset);
                  void generateRecommendations(preset);
                }}
                className="px-4 py-2 rounded-lg bg-[#EDE2D5] text-base font-medium text-[#3D3028] hover:bg-[#E1D1BF] transition-colors cursor-pointer text-left"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-5 rounded-xl bg-[#F4E3DC] border border-[#D4A798] text-[#6E2D1A] text-lg">
            {error}
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-1 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="p-6 sm:p-8 rounded-2xl bg-[#FBF7F2]/94 border border-[#DFD1C1] flex gap-6 animate-pulse"
              >
                <div className="w-28 aspect-[3/4] rounded-md bg-[#E7DACB]" />
                <div className="flex-1 space-y-3 py-2">
                  <div className="h-5 w-1/4 rounded bg-[#EDE2D5]" />
                  <div className="h-7 w-1/2 rounded bg-[#E7DACB]" />
                  <div className="h-5 w-full rounded bg-[#EDE2D5]" />
                  <div className="h-5 w-5/6 rounded bg-[#EDE2D5]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && recommendations.length > 0 && (
          <div className="grid grid-cols-1 gap-6">
            {recommendations.map((rec, index) => {
              const savedStatus = getLibraryStatus(rec);
              return (
                <article
                  key={`${rec.title}-${rec.author}`}
                  className="p-6 sm:p-8 rounded-2xl bg-[#FBF7F2]/94 border border-[#DFD1C1] flex flex-col sm:flex-row gap-6 items-start"
                >
                  <BookCover title={rec.title} author={rec.author} size="md" />
                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="space-y-1">
                      <p className="text-base font-medium text-[#8B4A32] tabular-nums">
                        {String(index + 1).padStart(2, '0')}. {rec.thematicBridge}
                      </p>
                      <h3 className="text-2xl sm:text-3xl font-serif font-medium text-[#231A16]">
                        {rec.title}
                      </h3>
                      <p className="text-lg text-[#4B3D35]">
                        {rec.author}
                        <span className="text-[#6B5B50] tabular-nums">
                          {' '}
                          · {rec.publishedYear} · {rec.pageCount} pages · {rec.genres.join(' · ')}
                        </span>
                      </p>
                    </div>

                    <p className="text-lg text-[#3C3029] leading-relaxed">{rec.whyItFits}</p>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      {savedStatus ? (
                        <span className="inline-flex items-center gap-2 text-base font-semibold text-[#6E4932]">
                          <Check size={18} />
                          {savedStatus === 'read'
                            ? 'Already on Have Read Shelf'
                            : 'Saved to Want to Read'}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={savingKey !== null}
                            onClick={() => void handleSaveRec(rec, 'want_to_read')}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-medium hover:bg-[#733B27] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <BookmarkPlus size={18} />
                            {savingKey === `${rec.title}-want_to_read`
                              ? 'Saving...'
                              : 'Save to Want to Read'}
                          </button>
                          <button
                            type="button"
                            disabled={savingKey !== null}
                            onClick={() => void handleSaveRec(rec, 'read')}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EDE2D5] text-[#231A16] text-base font-medium hover:bg-[#E1D1BF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Check size={18} />
                            {savingKey === `${rec.title}-read`
                              ? 'Logging...'
                              : 'Already Read'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

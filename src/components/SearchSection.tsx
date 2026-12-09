import { useState } from 'react';
import { BookmarkPlus, Check, Loader2, Search } from 'lucide-react';
import type { BookDraftInput, BookEntry, SearchBookResult, ShelfStatus } from '../types';
import { BookCover } from './BookCover';

interface SearchSectionProps {
  existingBooks: BookEntry[];
  onSaveBook: (draft: BookDraftInput) => Promise<void>;
  onOpenManualAdd: () => void;
}

const SUGGESTED_QUERIES = [
  'Kazuo Ishiguro',
  'Toni Morrison',
  'Architecture & Cities',
  'Ocean Vuong',
  'Japanese Literature',
];

export function SearchSection({
  existingBooks,
  onSaveBook,
  onOpenManualAdd,
}: SearchSectionProps) {
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<SearchBookResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  async function runSearch(term: string) {
    const clean = term.trim();
    if (clean.length < 2) {
      setError('Enter at least two characters to search the catalog.');
      return;
    }

    setLoading(true);
    setError('');
    setHasSearched(true);
    try {
      const response = await fetch(`/api/books/search?q=${encodeURIComponent(clean)}`);
      const payload = (await response.json()) as {
        results?: SearchBookResult[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Could not search books right now.');
      }
      setResults(Array.isArray(payload.results) ? payload.results : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the book search catalog right now.'
      );
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function findExistingShelfStatus(item: SearchBookResult): ShelfStatus | null {
    const normalizedTitle = item.title.toLowerCase().trim();
    const match = existingBooks.find(
      (b) =>
        (item.openLibraryKey && b.openLibraryKey === item.openLibraryKey) ||
        b.title.toLowerCase().trim() === normalizedTitle
    );
    return match ? match.status : null;
  }

  async function handleQuickAdd(item: SearchBookResult, status: ShelfStatus) {
    const key = `${item.openLibraryKey || item.title}-${status}`;
    setSavingKey(key);
    try {
      await onSaveBook({
        title: item.title,
        author: item.author,
        status,
        rating: 0,
        review: '',
        favoriteQuote: '',
        genres: item.genres,
        publishedYear: item.publishedYear,
        pageCount: item.pageCount,
        coverUrl: item.coverUrl,
        openLibraryKey: item.openLibraryKey,
        dateFinished: status === 'read' ? new Date().toISOString().slice(0, 10) : '',
      });
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <section id="discover" className="py-12 sm:py-16">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-base font-medium text-[#8B4A32]">Open Library Catalog</p>
            <h2 className="text-3xl sm:text-4xl font-serif font-medium text-[#231A16]">
              Find New Titles for Your Shelves
            </h2>
            <p className="text-lg text-[#4B3D35] leading-relaxed">
              Search by title, author, or subject to add books directly to your future reading list or log past favorites.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenManualAdd}
            className="self-start lg:self-auto px-5 py-3 rounded-xl border border-[#CBBAA6] bg-[#FBF7F2] text-base font-medium text-[#231A16] hover:bg-[#EDE2D5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Add Title Manually
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(queryText);
          }}
          className="flex flex-col sm:flex-row gap-3.5"
        >
          <div className="relative flex-1">
            <Search
              size={22}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7A685C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search titles, authors, or topics (e.g. Elena Ferrante, botanicals...)"
              aria-label="Search for new books"
              className="w-full pl-12 pr-4 py-4 rounded-xl bg-[#FBF7F2] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-8 py-4 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-lg font-semibold hover:bg-[#733B27] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-2.5"
          >
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Searching...
              </>
            ) : (
              'Search Books'
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-base text-[#6B5B50]">Try searching:</span>
          {SUGGESTED_QUERIES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQueryText(sample);
                void runSearch(sample);
              }}
              className="px-4 py-2 rounded-lg bg-[#EDE2D5] text-base font-medium text-[#3D3028] hover:bg-[#E2D3C1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-5 rounded-xl bg-[#F4E3DC] border border-[#D4A798] text-[#6E2D1A] text-lg">
            {error}
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="p-6 rounded-2xl bg-[#FBF7F2] border border-[#E3D6C7] flex gap-5 animate-pulse"
              >
                <div className="w-28 aspect-[3/4] rounded-md bg-[#E7DACB]" />
                <div className="flex-1 space-y-3 py-2">
                  <div className="h-6 w-3/4 rounded bg-[#E7DACB]" />
                  <div className="h-5 w-1/2 rounded bg-[#EDE2D5]" />
                  <div className="h-4 w-2/3 rounded bg-[#EDE2D5]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && hasSearched && !error && results.length === 0 && (
          <div className="p-10 rounded-2xl bg-[#FBF7F2] border border-[#DFD1C1] text-center space-y-4">
            <h3 className="text-2xl font-serif text-[#231A16]">No matching titles found</h3>
            <p className="text-lg text-[#5A4A40] max-w-lg mx-auto">
              Try a broader title or author spelling, or add the book directly to your personal shelf.
            </p>
            <button
              type="button"
              onClick={onOpenManualAdd}
              className="px-6 py-3 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-semibold hover:bg-[#733B27] transition-colors cursor-pointer"
            >
              Add Title Manually
            </button>
          </div>
        )}

        {!loading && results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {results.map((item) => {
              const inLibraryStatus = findExistingShelfStatus(item);
              const metaParts = [
                item.publishedYear > 0 ? String(item.publishedYear) : null,
                item.pageCount > 0 ? `${item.pageCount} pages` : null,
                item.genres.length > 0 ? item.genres.slice(0, 2).join(' · ') : null,
              ].filter(Boolean);

              return (
                <article
                  key={item.openLibraryKey || `${item.title}-${item.author}`}
                  className="p-6 rounded-2xl bg-[#FBF7F2]/94 border border-[#DFD1C1] flex flex-col sm:flex-row gap-5 items-start"
                >
                  <BookCover
                    title={item.title}
                    author={item.author}
                    coverUrl={item.coverUrl}
                    size="md"
                  />
                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="space-y-1">
                      <h3 className="text-xl sm:text-2xl font-serif font-medium text-[#231A16] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-lg text-[#4B3D35]">{item.author}</p>
                      {metaParts.length > 0 && (
                        <p className="text-base text-[#6B5B50] tabular-nums">
                          {metaParts.join(' · ')}
                        </p>
                      )}
                    </div>

                    {item.excerpt && (
                      <p className="text-base text-[#5A4A40] line-clamp-2 leading-relaxed">
                        {item.excerpt}
                      </p>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      {inLibraryStatus ? (
                        <span className="inline-flex items-center gap-2 text-base font-semibold text-[#6E4932]">
                          <Check size={18} />
                          {inLibraryStatus === 'read'
                            ? 'On Have Read Shelf'
                            : 'On Want to Read Shelf'}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={savingKey !== null}
                            onClick={() => void handleQuickAdd(item, 'want_to_read')}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-medium hover:bg-[#733B27] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <BookmarkPlus size={18} />
                            {savingKey === `${item.openLibraryKey || item.title}-want_to_read`
                              ? 'Saving...'
                              : 'Want to Read'}
                          </button>
                          <button
                            type="button"
                            disabled={savingKey !== null}
                            onClick={() => void handleQuickAdd(item, 'read')}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EDE2D5] text-[#231A16] text-base font-medium hover:bg-[#E1D1BF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Check size={18} />
                            {savingKey === `${item.openLibraryKey || item.title}-read`
                              ? 'Logging...'
                              : 'Mark as Read'}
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

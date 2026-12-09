import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { BookEntry, ShelfStatus } from '../types';
import { BookCover } from './BookCover';
import { StarRating } from './StarRating';

interface BookDetailModalProps {
  book: BookEntry | null;
  onClose: () => void;
  onSave: (
    bookId: string,
    updates: {
      title: string;
      author: string;
      status: ShelfStatus;
      rating: number;
      review: string;
      favoriteQuote: string;
      genres: string[];
      publishedYear: number;
      pageCount: number;
      dateFinished: string;
    }
  ) => Promise<void>;
  onDelete: (bookId: string) => Promise<void>;
}

export function BookDetailModal({ book, onClose, onSave, onDelete }: BookDetailModalProps) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [status, setStatus] = useState<ShelfStatus>('want_to_read');
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [favoriteQuote, setFavoriteQuote] = useState('');
  const [genresText, setGenresText] = useState('');
  const [publishedYear, setPublishedYear] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [dateFinished, setDateFinished] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (book) {
      setTitle(book.title);
      setAuthor(book.author);
      setStatus(book.status);
      setRating(book.rating);
      setReview(book.review);
      setFavoriteQuote(book.favoriteQuote);
      setGenresText(book.genres.join(', '));
      setPublishedYear(book.publishedYear > 0 ? String(book.publishedYear) : '');
      setPageCount(book.pageCount > 0 ? String(book.pageCount) : '');
      setDateFinished(book.dateFinished || '');
      setConfirmDelete(false);
      setError('');
    }
  }, [book]);

  if (!book) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!book) return;
    if (!title.trim() || !author.trim()) {
      setError('Please enter both a book title and author.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const genres = genresText
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
        .slice(0, 8);

      await onSave(book.id, {
        title: title.trim(),
        author: author.trim(),
        status,
        rating,
        review: review.trim(),
        favoriteQuote: favoriteQuote.trim(),
        genres,
        publishedYear: Number(publishedYear) || 0,
        pageCount: Number(pageCount) || 0,
        dateFinished: status === 'read' ? dateFinished.trim() : '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your updates.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!book) return;
    setSaving(true);
    setError('');
    try {
      await onDelete(book.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove this book.');
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#231A16]/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-detail-title"
    >
      <div className="bg-[#FBF7F2] border border-[#DFD1C1] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-start justify-between gap-4 p-6 sm:p-8 border-b border-[#E7DACB]">
          <div className="flex items-start gap-5">
            <BookCover title={title || book.title} author={author || book.author} coverUrl={book.coverUrl} size="md" />
            <div className="space-y-1.5">
              <p className="text-base font-medium text-[#8B4A32]">
                {status === 'read' ? 'Finished Reading' : 'On Future Reading List'}
              </p>
              <h2 id="book-detail-title" className="text-2xl sm:text-3xl font-serif font-medium text-[#231A16]">
                {book.title}
              </h2>
              <p className="text-lg text-[#5A4A40]">by {book.author}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close book details"
            className="p-2.5 rounded-lg text-[#5A4A40] hover:bg-[#EDE2D5] hover:text-[#231A16] transition-colors cursor-pointer shrink-0"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-[#F4E3DC] border border-[#D4A798] text-[#6E2D1A] text-base">
              {error}
            </div>
          )}

          <div className="space-y-2.5">
            <label className="block text-base font-semibold text-[#231A16]">Reading Shelf</label>
            <div className="inline-flex p-1.5 rounded-xl bg-[#EDE2D5] border border-[#DFD1C1] gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setStatus('want_to_read');
                }}
                className={`px-5 py-2.5 rounded-lg text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  status === 'want_to_read'
                    ? 'bg-[#FBF7F2] text-[#231A16] shadow-xs'
                    : 'text-[#5A4A40] hover:text-[#231A16]'
                }`}
              >
                Want to Read
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus('read');
                  if (!dateFinished) {
                    setDateFinished(new Date().toISOString().slice(0, 10));
                  }
                }}
                className={`px-5 py-2.5 rounded-lg text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  status === 'read'
                    ? 'bg-[#8B4A32] text-[#FBF7F2] shadow-xs'
                    : 'text-[#5A4A40] hover:text-[#231A16]'
                }`}
              >
                Have Read
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label htmlFor="edit-title" className="block text-base font-semibold text-[#231A16]">
                Title
              </label>
              <input
                id="edit-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={300}
                required
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="edit-author" className="block text-base font-semibold text-[#231A16]">
                Author
              </label>
              <input
                id="edit-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={200}
                required
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-base font-semibold text-[#231A16]">Your Rating</span>
            <StarRating value={rating} onChange={setRating} size="lg" />
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-review" className="block text-base font-semibold text-[#231A16]">
              Personal Review & Notes
            </label>
            <textarea
              id="edit-review"
              rows={4}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              maxLength={5000}
              placeholder="What lingered with you about the prose, characters, or ideas?"
              className="w-full px-4 py-3.5 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] leading-relaxed focus:outline-2 focus:outline-[#8B4A32]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-quote" className="block text-base font-semibold text-[#231A16]">
              Favorite Passage or Quote (Optional)
            </label>
            <textarea
              id="edit-quote"
              rows={2}
              value={favoriteQuote}
              onChange={(e) => setFavoriteQuote(e.target.value)}
              maxLength={1000}
              placeholder="A line worth returning to..."
              className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] font-serif italic focus:outline-2 focus:outline-[#8B4A32]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label htmlFor="edit-year" className="block text-base font-semibold text-[#231A16]">
                Year Published
              </label>
              <input
                id="edit-year"
                type="number"
                min={0}
                max={3000}
                value={publishedYear}
                onChange={(e) => setPublishedYear(e.target.value)}
                placeholder="e.g. 2020"
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] tabular-nums focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="edit-pages" className="block text-base font-semibold text-[#231A16]">
                Page Count
              </label>
              <input
                id="edit-pages"
                type="number"
                min={0}
                max={10000}
                value={pageCount}
                onChange={(e) => setPageCount(e.target.value)}
                placeholder="e.g. 320"
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] tabular-nums focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="edit-finished" className="block text-base font-semibold text-[#231A16]">
                Date Finished
              </label>
              <input
                id="edit-finished"
                type="date"
                value={dateFinished}
                onChange={(e) => setDateFinished(e.target.value)}
                disabled={status !== 'read'}
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] disabled:opacity-50 focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-genres" className="block text-base font-semibold text-[#231A16]">
              Genres or Themes (comma-separated)
            </label>
            <input
              id="edit-genres"
              type="text"
              value={genresText}
              onChange={(e) => setGenresText(e.target.value)}
              placeholder="Literary Fiction, Essays, History"
              className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
            />
          </div>

          <div className="pt-4 border-t border-[#E7DACB] flex flex-wrap items-center justify-between gap-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-base font-medium text-[#7A3828] hover:bg-[#F4E3DC] transition-colors cursor-pointer"
              >
                <Trash2 size={18} />
                Remove Book
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-lg bg-[#8F2D1D] text-[#FBF7F2] text-base font-medium hover:bg-[#732215] transition-colors cursor-pointer"
                >
                  Confirm Removal
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2.5 rounded-lg text-base font-medium text-[#5A4A40] hover:bg-[#EDE2D5] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 rounded-xl text-base font-medium text-[#4B3D35] hover:bg-[#EDE2D5] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-7 py-3 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-semibold hover:bg-[#733B27] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { X } from 'lucide-react';
import type { BookDraftInput, ShelfStatus } from '../types';
import { StarRating } from './StarRating';

interface AddBookModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (draft: BookDraftInput) => Promise<void>;
}

export function AddBookModal({ open, onClose, onAdd }: AddBookModalProps) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [status, setStatus] = useState<ShelfStatus>('read');
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [genresText, setGenresText] = useState('');
  const [publishedYear, setPublishedYear] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !author.trim()) {
      setError('Please provide both the title and author.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const genres = genresText
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
        .slice(0, 8);

      await onAdd({
        title: title.trim(),
        author: author.trim(),
        status,
        rating: status === 'read' ? rating : 0,
        review: review.trim(),
        genres,
        publishedYear: Number(publishedYear) || 0,
        pageCount: Number(pageCount) || 0,
        dateFinished: status === 'read' ? new Date().toISOString().slice(0, 10) : '',
      });

      setTitle('');
      setAuthor('');
      setRating(0);
      setReview('');
      setGenresText('');
      setPublishedYear('');
      setPageCount('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add this book.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#231A16]/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-book-heading"
    >
      <div className="bg-[#FBF7F2] border border-[#DFD1C1] rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between gap-4 p-6 sm:p-8 border-b border-[#E7DACB]">
          <div>
            <p className="text-base font-medium text-[#8B4A32]">Manual Entry</p>
            <h2 id="add-book-heading" className="text-2xl sm:text-3xl font-serif font-medium text-[#231A16]">
              Log a Book to Your Shelf
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add book dialog"
            className="p-2.5 rounded-lg text-[#5A4A40] hover:bg-[#EDE2D5] transition-colors cursor-pointer"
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
            <label className="block text-base font-semibold text-[#231A16]">Choose Shelf</label>
            <div className="inline-flex p-1.5 rounded-xl bg-[#EDE2D5] border border-[#DFD1C1] gap-1.5">
              <button
                type="button"
                onClick={() => setStatus('read')}
                className={`px-5 py-2.5 rounded-lg text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  status === 'read'
                    ? 'bg-[#8B4A32] text-[#FBF7F2]'
                    : 'text-[#5A4A40] hover:text-[#231A16]'
                }`}
              >
                Have Read
              </button>
              <button
                type="button"
                onClick={() => setStatus('want_to_read')}
                className={`px-5 py-2.5 rounded-lg text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  status === 'want_to_read'
                    ? 'bg-[#FBF7F2] text-[#231A16] shadow-xs'
                    : 'text-[#5A4A40] hover:text-[#231A16]'
                }`}
              >
                Want to Read
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label htmlFor="add-title" className="block text-base font-semibold text-[#231A16]">
                Book Title
              </label>
              <input
                id="add-title"
                type="text"
                required
                maxLength={300}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Persuasion"
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="add-author" className="block text-base font-semibold text-[#231A16]">
                Author
              </label>
              <input
                id="add-author"
                type="text"
                required
                maxLength={200}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. Jane Austen"
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
          </div>

          {status === 'read' && (
            <div className="space-y-2">
              <span className="block text-base font-semibold text-[#231A16]">Your Rating</span>
              <StarRating value={rating} onChange={setRating} size="lg" />
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="add-review" className="block text-base font-semibold text-[#231A16]">
              {status === 'read' ? 'Review & Impressions' : 'Why You Want to Read It'}
            </label>
            <textarea
              id="add-review"
              rows={3}
              maxLength={5000}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="Write your thoughts or notes..."
              className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label htmlFor="add-genres" className="block text-base font-semibold text-[#231A16]">
                Genres
              </label>
              <input
                id="add-genres"
                type="text"
                value={genresText}
                onChange={(e) => setGenresText(e.target.value)}
                placeholder="Classics, Fiction"
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] placeholder:text-[#8A776A] focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="add-year" className="block text-base font-semibold text-[#231A16]">
                Year
              </label>
              <input
                id="add-year"
                type="number"
                min={0}
                max={3000}
                value={publishedYear}
                onChange={(e) => setPublishedYear(e.target.value)}
                placeholder="1817"
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] tabular-nums focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="add-pages" className="block text-base font-semibold text-[#231A16]">
                Pages
              </label>
              <input
                id="add-pages"
                type="number"
                min={0}
                max={10000}
                value={pageCount}
                onChange={(e) => setPageCount(e.target.value)}
                placeholder="256"
                className="w-full px-4 py-3 rounded-xl bg-[#F6EFE7] border border-[#D8C8B6] text-lg text-[#231A16] tabular-nums focus:outline-2 focus:outline-[#8B4A32]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E7DACB] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl text-base font-medium text-[#4B3D35] hover:bg-[#EDE2D5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-7 py-3 rounded-xl bg-[#8B4A32] text-[#FBF7F2] text-base font-semibold hover:bg-[#733B27] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Adding...' : 'Add to Shelf'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

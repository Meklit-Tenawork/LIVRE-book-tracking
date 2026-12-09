export type ShelfStatus = 'read' | 'want_to_read';

export interface UserProfile {
  uid: string;
  displayName: string;
  readingGoal: number;
}

export interface BookEntry {
  id: string;
  ownerId: string;
  title: string;
  author: string;
  status: ShelfStatus;
  rating: number;
  review: string;
  favoriteQuote: string;
  genres: string[];
  publishedYear: number;
  pageCount: number;
  coverUrl: string;
  openLibraryKey: string;
  dateFinished: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BookDraftInput {
  title: string;
  author: string;
  status: ShelfStatus;
  rating?: number;
  review?: string;
  favoriteQuote?: string;
  genres?: string[];
  publishedYear?: number;
  pageCount?: number;
  coverUrl?: string;
  openLibraryKey?: string;
  dateFinished?: string;
}

export interface SearchBookResult {
  openLibraryKey: string;
  title: string;
  author: string;
  publishedYear: number;
  pageCount: number;
  genres: string[];
  coverUrl: string;
  excerpt: string;
}

export interface BookRecommendation {
  title: string;
  author: string;
  publishedYear: number;
  pageCount: number;
  genres: string[];
  thematicBridge: string;
  whyItFits: string;
}

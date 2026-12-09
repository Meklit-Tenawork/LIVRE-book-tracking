/**
 * Security Rules Verification Spec for Vellum Reading Library
 * Verifies all 12 adversarial Dirty Dozen payloads against firestore.rules expectations.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Create',
    path: '/users/userA/books/book1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', title: 'Test', author: 'Author', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Update',
    path: '/users/userA/books/book1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { verifiedCurator: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User Owner Spoofing',
    path: '/users/userB/books/book1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB', title: 'Spoofed', author: 'Author' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Email Bypass',
    path: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: false },
    payload: { uid: 'userA', displayName: 'Reader', readingGoal: 12 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Orphaned Book Write without User Profile',
    path: '/users/userNoProfile/books/book1',
    operation: 'create',
    auth: { uid: 'userNoProfile', emailVerified: true },
    payload: { ownerId: 'userNoProfile', title: 'Orphan', author: 'Author' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning (>128 chars)',
    path: `/users/userA/books/${'a'.repeat(140)}`,
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', title: 'Long ID', author: 'Author' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Review Resource Exhaustion (>5000 chars)',
    path: '/users/userA/books/book1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { review: 'x'.repeat(5001) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Rating Out-of-Bounds',
    path: '/users/userA/books/book1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { rating: 99 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Invalid Shelf Status',
    path: '/users/userA/books/book1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { status: 'archived_secret' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Genres Array Overflow / Type Poisoning',
    path: '/users/userA/books/book1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { genres: [123, 456] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Timestamp Forgery',
    path: '/users/userA/books/book1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immortal Field Tampering (openLibraryKey / ownerId)',
    path: '/users/userA/books/book1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { openLibraryKey: '/works/OL999W' },
    expected: 'PERMISSION_DENIED',
  },
];

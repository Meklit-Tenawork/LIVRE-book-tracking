# Security Specification — Vellum Reading Library

## 1. Data Invariants
1. **Strict Ownership Isolation**: A user can only read, list, create, update, or delete their own `/users/{userId}` document and `/users/{userId}/books/{bookId}` subcollection documents. Blanket reads and cross-user queries are forbidden.
2. **Master Gate Consistency**: A `BookEntry` cannot be created unless the parent `/users/{userId}` document already exists and belongs to the verified `request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `ownerId`, `uid`, `openLibraryKey`, and `createdAt` can never be altered after creation. `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Verified Identity**: All read and write operations require `request.auth != null && request.auth.token.email_verified == true`.
5. **Bounded Payloads**: Every string, array, integer, and document ID is strictly typed, length-bounded, and regex-validated (`^[a-zA-Z0-9_\-]+$` for IDs) with closed key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Create**: Book payload containing `{ ..., isAdmin: true }` -> Rejected by `hasOnly(...)`.
2. **Shadow Field Injection on Update**: Book update attempting to set `{ ..., verifiedCurator: true }` -> Rejected by `affectedKeys().hasOnly(...)`.
3. **Cross-User Owner Spoofing**: User A writing to `/users/userB/books/book1` or setting `ownerId: "userB"` -> Rejected by `isOwner(userId)` and `data.ownerId == request.auth.uid`.
4. **Unverified Email Bypass**: Request with `request.auth.token.email_verified == false` -> Rejected by `isVerified()`.
5. **Orphaned Book Write**: Creating `/users/userA/books/book1` when `/users/userA` does not exist -> Rejected by `exists(/databases/$(database)/documents/users/$(userId))`.
6. **ID Poisoning**: Document ID exceeding 128 chars or containing `../` / spaces -> Rejected by `isValidId()`.
7. **Review Resource Exhaustion**: `review` string > 5000 chars -> Rejected by `data.review.size() <= 5000`.
8. **Rating Out-of-Bounds / Type Poisoning**: `rating: 99` or `rating: "five"` -> Rejected by `data.rating is int && data.rating >= 0 && data.rating <= 5`.
9. **Invalid Shelf Status**: `status: "archived_secret"` -> Rejected by `data.status in ['read', 'want_to_read']`.
10. **Array Overflow / Type Poisoning**: `genres` with 12 elements or non-string first element `[123]` -> Rejected by `data.genres.size() <= 8` and `data.genres[0] is string`.
11. **Timestamp Forgery**: Providing a past/future `createdAt` or `updatedAt` not equal to `request.time` -> Rejected by `== request.time`.
12. **Immortal Field Tampering**: Updating `createdAt`, `ownerId`, or `openLibraryKey` on an existing book -> Rejected by immutability guards and `affectedKeys().hasOnly(...)`.

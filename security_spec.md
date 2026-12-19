# FragGrid Firestore Security Specification

## Data Invariants
1. A user in `users/{uid}` can only read/write their own document and can never assign or promote themselves to `admin`.
2. A `(game, gameUid)` tuple is globally unique via `gameUidBindings/{game}_{normalizedUid}`. A user cannot claim, verify, or register a `gameUid` already bound to another user for the same game.
3. Private room credentials live strictly in `tournaments/{tournamentId}/secrets/room` and are readable ONLY by admins OR verified signed-in players who hold a `registrations/{tournamentId}_{uid}` document AND (`request.time >= tournament.roomRevealAt` OR `releasedByAdmin == true`).
4. Duplicate match results for the same `(tournamentId, matchId)` are prevented by using deterministic document IDs (`{tournamentId}_{matchId}`) and restricting writes strictly to admins.
5. Every `create` timestamp (`createdAt`, `updatedAt`, `publishedAt`) must equal `request.time`.
6. Every string and list enforces explicit `.size()` bounds.

## Dirty Dozen Attack Payloads
1. Self-escalation: user creates `users/{uid}` with `role: "admin"` -> DENIED.
2. Profile role tampering: user updates `users/{uid}` changing `role` from `"player"` to `"admin"` -> DENIED.
3. Email spoofing: unverified token with admin email calls admin-only write -> DENIED (`email_verified == true` required).
4. PII scrape: player A attempts `get`/`list` on `users` belonging to player B -> DENIED.
5. UID hijacking: player B attempts `create`/`update` on `gameUidBindings/bgmi_5491827364` owned by player A -> DENIED.
6. Self-verifying gameProfile: player creates `gameProfiles/{uid}_bgmi` setting `verificationStatus: "verified"` without admin approval -> DENIED (or restricted to non-bound check; only admin or verified AI server flow, wait: note client-side players submit `"pending"` unless admin approves!).
7. Early room peek: registered player reads `tournaments/{id}/secrets/room` when `request.time < roomRevealAt` and `releasedByAdmin == false` -> DENIED.
8. Unregistered room peek: unregistered player reads `tournaments/{id}/secrets/room` after `roomRevealAt` -> DENIED.
9. Shadow field injection: player submits `registrations/{id}` with extra field `isAdmin: true` -> DENIED (`hasOnly`).
10. ID poisoning: attacker writes document ID containing > 128 chars or special characters -> DENIED (`isValidId`).
11. Timestamp spoofing: attacker writes `registrations/{id}` with forged past `createdAt` -> DENIED (`== request.time`).
12. Fake match result: non-admin attempts to create `matchResults/{id}` -> DENIED.

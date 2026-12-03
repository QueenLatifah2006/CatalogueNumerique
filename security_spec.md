# Security Specification — Maison K (Firestore Zero-Trust Rules)

## 1. Data Invariants

1. **Public vs Private Catalog Isolation (RG05)**:
   - Public visitors (`request.auth == null` or non-admin authenticated users) can ONLY read (`get` and `list`) documents in `/products/{productId}` where `resource.data.publishStatus == 'published'`.
   - Any `draft` or `archived` article is strictly unreadable and un-listable by non-admins.
2. **Strict Admin Allowlist & Verified Email**:
   - Admin privileges require `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrapped owner email (`latifahdjaboume@gmail.com`) or an existing `/admins/{request.auth.uid}` record.
   - `allow list` never invokes `get()` or `exists()` to prevent O(n) read amplification; admin `list` checks `isBootstrappedAdmin()` directly on the verified token claim.
3. **Publication Integrity (RG01)**:
   - A product cannot be created or updated with `publishStatus == 'published'` unless `name.size() >= 2`, `category.size() >= 1`, `images.size() >= 1`, and `ref` matches `^[A-Z0-9_-]{1,40}$`.
4. **Split Settings Isolation (PII & Atelier Separation)**:
   - `/settings/public` stores only public storefront display metadata (`boutiqueName`, `city`, `countryCode`, `whatsappNumber`, `whatsappDisplay`, `currency`).
   - `/settings/atelier` stores private admin identity (`adminName`, `adminInitials`) and catalog taxonomy lists (`categories`, `fabrics`, `embroideries`, `sizes`), strictly unreadable by non-admins.
5. **Immutable Audit Trail**:
   - `/auditLogs/{entryId}` is append-only for admins; `update` and `delete` are unconditionally denied (`if false;`).
6. **Temporal & Ownership Immutability + Strict Keys**:
   - Every write enforces `keys().hasAll(...)` and `keys().hasOnly(...)` with strict `.size()` bounds on all strings/arrays and `createdAt == request.time` on creation (`createdAt` immutable and `updatedAt == request.time` on update). `ownerUid` must equal `request.auth.uid` on creation and remain immutable on updates.

---

## 2. The "Dirty Dozen" Adversarial Payloads

All 12 payloads below MUST evaluate to `PERMISSION_DENIED`:

1. **Unauthenticated Product Create**: Anonymous visitor tries `setDoc(/products/prod-1, ...)` -> Denied (`!isAdmin()`).
2. **Non-Admin Authenticated Product Create**: Random signed-in Google user (`other@gmail.com`, `email_verified: true`) tries creating `/products/prod-1` -> Denied (`!isAdmin()`).
3. **Unverified Admin Email Spoof**: User with `email: 'latifahdjaboume@gmail.com'` and `email_verified: false` tries reading drafts or writing `/products/prod-1` -> Denied (`email_verified != true`).
4. **Public Draft Scrape (`get` & `list`)**: Public visitor attempts `get(/products/draft-1)` or `list(/products)` without `where('publishStatus', '==', 'published')` -> Denied by `resource.data.publishStatus == 'published'`.
5. **Shadow / Ghost Field Injection**: Admin (or attacker) sends valid product payload plus `{ isFeaturedHacker: true }` or `{ role: 'superadmin' }` -> Denied (`keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`).
6. **RG01 Bypass (Publishing without photo/category)**: Admin tries setting `publishStatus: 'published'` with `images: []` or `category: ''` -> Denied by `isValidProduct`.
7. **ID Poisoning**: Admin attempts creating `/products/bad$id..with.1500chars` -> Denied (`!isValidId(productId)`).
8. **Resource Exhaustion (1MB String / Oversized Array)**: Payload includes `name` of 2,000 chars or `images` with 25 entries or non-HTTP `javascript:alert(1)` image URL -> Denied by `.size()` and regex checks.
9. **Timestamp Forgery & Immutable Field Tampering**: Admin attempts creating product with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`, or updating `createdAt` / `ownerUid` -> Denied.
10. **Atelier Settings Leak**: Public visitor or non-admin authenticated user attempts `get(/settings/atelier)` -> Denied (`!isAdmin()`).
11. **Audit Log Tampering / Deletion**: Even admin attempts `updateDoc` or `deleteDoc` on `/auditLogs/aud-1` -> Denied (`allow update, delete: if false;`).
12. **Privilege Escalation on `/admins/{uid}`**: Non-bootstrapped user attempts creating `/admins/<theirUid>` with `{ role: 'admin' }` -> Denied (`!isBootstrappedAdmin()`).

# Sprout Security Specification (Phase 0)

## 1. Data Invariants
1. **Household Isolation**: Every household subcollection (`inventory`, `shopping`, `savedRecipes`, `activities`, `notifications`, `chatMessages`, `members`) requires active membership in `/households/{householdId}/members/{request.auth.uid}` (or admin override).
2. **PII Isolation**: User email addresses and notification/privacy controls live in `/users/{userId}/private/info` and are strictly readable and writable only by `request.auth.uid == userId` or `isAdmin()`.
3. **Role Integrity**: Ordinary users cannot self-assign `isAdmin()` or write to `/admins/{uid}`, `/foodCategories`, `/curatedRecipes`, or `/wasteGuides`. Household `viewer` members can read household data and chat, `editor` members can manage inventory/shopping/recipes/activities, and only `owner` can manage household settings and member roles.
4. **Verified Identity & Immutability**: All standard writes require `request.auth.token.email_verified == true`. Immutable ownership and creation timestamps (`createdAt`, `updatedAt`) are enforced against `request.time`.
5. **Strict Schema & Size Caps**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings and arrays have bounded sizes, and shadow/ghost fields are blocked with `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Payloads
1. **Self-Elevation to Admin**: Attempt to write `/admins/{attackerUid}` as a standard user -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Inventory Create**: Attempt to create `/households/{hid}/inventory/{id}` with extra field `isAdminApproved: true` -> `PERMISSION_DENIED`.
3. **Cross-Household Read**: User B (not a member of Household A) attempts `get` or `list` on `/households/householdA/inventory` -> `PERMISSION_DENIED`.
4. **PII Scraping**: User B attempts `get` on `/users/userA/private/info` -> `PERMISSION_DENIED`.
5. **Unverified Email Spoofing**: Token with `email: "kavitasirvastav123@gmail.com"` and `email_verified: false` attempts admin write -> `PERMISSION_DENIED`.
6. **Viewer Mutating Inventory**: Household member with `role: "viewer"` attempts to create or delete `/households/{hid}/inventory/{id}` -> `PERMISSION_DENIED`.
7. **Owner ID Hijacking on Update**: Household `editor` attempts to change `household.ownerId` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Attempt to create `/households/{hid}/inventory/bad$id_with_1500_chars...` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Attempt to create `/households/{hid}/inventory/{id}` with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
10. **Terminal State Violation on Feedback**: Non-admin user attempts to update `/feedback/{id}` from `status: "open"` to `status: "resolved"` -> `PERMISSION_DENIED`.
11. **Unbounded Array / Payload Bomb**: Attempt to save a recipe with 200 ingredients or 50KB content string -> `PERMISSION_DENIED`.
12. **Orphaned Subcollection Write**: Attempt to create `/households/nonexistent/inventory/{id}` -> `PERMISSION_DENIED`.

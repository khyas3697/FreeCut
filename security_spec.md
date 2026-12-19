# Security Specification (`security_spec.md`)

## Data Invariants
1. Every document under `/users/{userId}/exports/{exportId}` and `/users/{userId}/private/preferences` belongs exclusively to the verified Firebase Auth user whose UID equals `{userId}`.
2. No unauthenticated or unverified (`email_verified != true`) user can read, list, create, update, or delete any document.
3. No shadow/ghost fields are accepted on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
4. `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. All string fields enforce explicit `.size()` bounds and ID fields match `^[a-zA-Z0-9_\\-]+$`.
6. Media blobs, base64 strings, and OAuth access tokens are never persisted to Firestore.

## Dirty Dozen Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. Unauthenticated `get` on `/users/uidA/exports/exp1`
2. Authenticated user `uidB` attempting `get` or `list` on `/users/uidA/exports`
3. Authenticated user `uidA` with `email_verified: false` creating `/users/uidA/exports/exp1`
4. `create` with spoofed `ownerId: "uidB"` under `/users/uidA/exports/exp1`
5. `create` with ghost shadow field `{ ..., isAdmin: true }`
6. `create` with oversized `exportId` (>128 chars or containing spaces/symbols)
7. `create` with oversized `filename` (>180 chars) or `geoLabel` (>60 chars)
8. `create` with invalid `kind: "executable"` or `filterIntensity: 500`
9. `create` with client-forged `createdAt` not equal to `request.time`
10. `update` mutating immutable `ownerId` or `createdAt`
11. `update` changing a whitelisted field (`geoLabel`) to an invalid type (number or >60 char string)
12. `create` or `update` on `/users/uidA/private/preferences` with invalid `theme: "system"` or missing `updatedAt == request.time`

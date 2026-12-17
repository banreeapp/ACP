# Security Specification — Donphut Hospital ACP Documentation

## Data Invariants
1. **Verified Staff Gate**: Every read/write to `acp_records` and `facilities` requires `request.auth != null && request.auth.token.email_verified == true` AND either bootstrapped admin (`banreeapp@gmail.com`) or an approved record in `staff_profiles/{uid}` (`status == 'approved'`).
2. **PII Isolation (`staff_profiles`)**: Staff emails and profiles can only be read (`get`) by the profile owner (`uid == request.auth.uid`) or an `admin`. Only `admin` can `list` `staff_profiles` or change `role`/`status`.
3. **Privilege Escalation Prevention**: New `staff_profiles` documents created by non-admin users must strictly have `role == 'staff'` and `status == 'pending'`.
4. **Immutable Ownership & Timestamps**: `createdByUid` and `createdAt` are immutable after document creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Bounded Payload & Path IDs**: All document IDs (`recordId`, `facilityId`, `uid`, `logId`) must match `^[a-zA-Z0-9_-]+$` and `size() <= 128`. Every string field has strict `.size()` caps to prevent Denial-of-Wallet storage exhaustion.
6. **Immutable Append-Only Audit Trail (`/acp_records/{recordId}/audit_logs/{logId}`)**: Only approved staff may create or read audit logs for existing parent `acp_records`. `actorUid == request.auth.uid`, `createdAt == request.time`, and `update`/`delete` are strictly denied (`if false`).

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/acp_records/{id}` -> PERMISSION_DENIED.
2. Unverified email user (`email_verified == false`) attempting to read/write -> PERMISSION_DENIED.
3. Pending/non-approved user reading `/acp_records` -> PERMISSION_DENIED.
4. Non-admin staff attempting `role: 'admin'` or `status: 'approved'` on `staff_profiles` create -> PERMISSION_DENIED.
5. Staff updating their own `staff_profiles` document to elevate `role` or `status` -> PERMISSION_DENIED.
6. Shadow field injection (`isVerified: true`) on `acp_records` create or update -> PERMISSION_DENIED.
7. Oversized `recordId` (> 128 chars or invalid chars like `../`) -> PERMISSION_DENIED.
8. Oversized signature or text field (`notes` > 1000 chars) -> PERMISSION_DENIED.
9. Client-forged `createdAt` != `request.time` on create -> PERMISSION_DENIED.
10. Modifying `createdByUid` or `createdAt` on `acp_records` update -> PERMISSION_DENIED.
11. Non-admin reading another user's `staff_profiles/{otherUid}` -> PERMISSION_DENIED.
12. Non-admin deleting an `acp_records` document (only admin or original creator may archive/delete) -> PERMISSION_DENIED.
13. Updating or deleting an `/acp_records/{recordId}/audit_logs/{logId}` entry -> PERMISSION_DENIED.
14. Forging `actorUid != request.auth.uid` or creating an audit log under a non-existent `recordId` -> PERMISSION_DENIED.


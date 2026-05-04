# Security Specification - MCC x Vionix

## Data Invariants
- A student must have a unique `code` (UID).
- Attendance logs must reference a valid student.
- Once an attendance log reaches status 'EXITED', it can no longer be updated (except for correction by admin).

## The Dirty Dozen Payloads (Targeting for Deny)
1. Creating a student with a missing `code`.
2. Creating a student with an extremely long/malicious `id`.
3. Updating a student's `code` (should be immutable).
4. Creating an attendance log for a non-existent student (this is harder to enforce purely in rules without `get()`, but we can check if the ID format is correct).
5. Updating an attendance log's `entryTime` after creation.
6. Setting a status other than 'PRESENT', 'EXITED', or 'BLOCKED'.
7. Updating a student's `rank` with a negative number.
8. Injecting a 1MB string into the `name` field.
9. Creating a student without a `name`.
10. Deleting a student when not "authorized" (though we don't have per-user auth yet, we'll implement staff check if possible, or just strict schema for now).
11. Bypassing the `affectedKeys` check on attendance updates (e.g., trying to change `studentId`).
12. Creating a document in a collection not defined in the blueprint.

## Test Runner (Logic)
- `firestore.rules.test.ts` would verify these.

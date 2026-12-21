# Musafir Cafe — Security Specification (Phase 0)

## Data Invariants
1. Public catalog (`/menuItems`) is readable by anyone, but create/update/delete operations strictly require verified admin status (`isAdmin()`).
2. Private customer PII (`fullName`, `phone`, `email`) lives only in `/reservations` and `/orders`, and reads (`get` and `list`) are restricted to `isAdmin() || resource.data.userId == request.auth.uid`.
3. Duplicate table booking prevention uses non-PII `/tableSlots/{slotKey}` counters enforced atomically via `existsAfter`/`getAfter` when creating a reservation.
4. Client mutations on `/reservations`, `/orders`, `/menuItems`, `/tableSlots`, and `/reviews` must pass strict `hasAll` + `hasOnly` key validation, type checks, string size caps, and `request.time` server timestamps.
5. Admin status checks both `/admins/$(request.auth.uid)` and the bootstrapped verified owner email (`request.auth.token.email_verified == true`).
6. `/admins` is locked from all client writes.

## Adversarial Payloads Tested ("Dirty Dozen")
1. **Unverified Admin Email Spoof**: Create/delete `/menuItems` with `email == 'kuldeepsarwan9920@gmail.com'` and `email_verified == false` -> **DENIED**.
2. **Non-Admin Menu Write**: Authenticated customer updates price on `/menuItems/item1` -> **DENIED**.
3. **Cross-User Reservation Read**: Customer B calls `get` or `list` on Customer A's `/reservations` -> **DENIED**.
4. **Cross-User Order Read**: Customer B calls `get` or `list` on Customer A's `/orders` -> **DENIED**.
5. **Identity Spoofing on Reservation**: Customer A creates `/reservations/r1` with `userId: "customerB"` -> **DENIED**.
6. **Shadow Field Injection on Order**: Customer adds `isPaidOverride: true` to `/orders/o1` -> **DENIED**.
7. **Terminal State Modification**: Customer tries to reopen a `Cancelled` reservation -> **DENIED**.
8. **Fake Paid Status Spoof**: Customer creates `/orders/o2` with `paymentMethod: "Pay at Counter"` and `paymentStatus: "Paid"` -> **DENIED**.
9. **Over-Booked Slot Attack**: Customer creates reservation without incrementing `/tableSlots/{slotKey}` or past `maxTables` -> **DENIED**.
10. **Oversized Document ID Poisoning**: Request uses a 200-char or special-char document ID -> **DENIED**.
11. **Timestamp Forgery**: Client supplies a past `createdAt` instead of `request.time` -> **DENIED**.
12. **Unbounded Array Attack**: Order contains 25 line items -> **DENIED**.

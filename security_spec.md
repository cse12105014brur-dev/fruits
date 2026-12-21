# Security Specification — Premium Fruits BD

## 1. Data Invariants
1. Only verified admins (bootstrapped owner email with `email_verified == true` OR UID listed in `/admins/{uid}`) may create, edit, or delete `/products`, `/settings`, `/admins`, or update/delete `/orders` and `/corporateInquiries`.
2. Guest and signed-in customers can create `/orders/{orderId}` strictly with `status: 'pending'`, `paymentMethod: 'cod'`, server timestamp `request.time`, positive totals, bounded `items` (1–20), and no extra shadow fields.
3. Order PII (`customerName`, `phone`, `address`) is never publicly readable or listable. Public tracking uses `/orderTracking/{orderCode}` (`get`-only, `list` denied) containing only non-PII status metadata, synchronized atomically via `existsAfter()` on create.
4. Once an order reaches a terminal state (`delivered` or `cancelled`), non-admin updates are impossible (and admins retain explicit override capability).
5. `createdAt`, `id`, and `customerUid` are immutable after creation.
6. Every document ID path variable is hardened by `isValidId()`. Every string and list has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Product Injection**: `POST /products/p1` with no auth.
2. **Non-Admin Product Price Tampering**: Signed-in normal customer updates `/products/katimon-3kg` `basePrice: 1`.
3. **Spoofed Unverified Admin Email**: Auth token with `email: "cse12105014brur@gmail.com"` and `email_verified: false` reading `/orders`.
4. **Order Shadow Field Injection**: Creating `/orders/PF-1001` with extra key `isPaid: true` or `discountOverride: 9999`.
5. **Order Status Shortcutting on Create**: Creating `/orders/PF-1002` with `status: "delivered"`.
6. **Public Order PII Scraping**: Unauthenticated or non-admin `list` on `/orders` or `get` on another user's `/orders/PF-1001`.
7. **Order Tracking Enumeration**: Unauthenticated `list` on `/orderTracking`.
8. **Orphan Tracking Projection**: Creating `/orderTracking/PF-FAKE` without creating `/orders/PF-FAKE` in the same batch.
9. **Corporate Inquiry PII Leak**: Non-admin `list` or `get` on `/corporateInquiries`.
10. **Self-Assigned Admin Escalation**: Normal signed-in user creates `/admins/{ownUid}`.
11. **Oversized Poisoned ID / String**: Creating `/orders/{150-char-id}` or `address` > 300 chars.
12. **Client-Forged Timestamp**: Creating `/orders/PF-1003` with `createdAt` set to a past client timestamp instead of `request.time`.

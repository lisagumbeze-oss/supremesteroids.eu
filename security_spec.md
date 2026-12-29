# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Orders (`orders/{orderId}`)**: Initial writes must always have `status == "PENDING_PAYMENT"`, `paymentStatus == "PENDING"`, and no `trackingNumber`. Authenticated buyers can read only orders where `resource.data.userId == request.auth.uid`; guests cannot scrape orders. Only verified admins (`email_verified == true` and allowlisted email or `/admins/{uid}` doc) may approve payments or assign tracking numbers.
2. **Guest Tracking Projection (`order_tracking/{trackingHash}`)**: Keyed by 64-char hex SHA-256(`UPPER(orderNumber):LOWER(email)`). Zero PII stored (no email, name, street, phone). `list` is strictly denied (`allow list: if false;`) to prevent enumeration.
3. **Payment Proofs (`payment_proofs/{proofId}`)**: Only metadata is stored (no raw base64 blobs). Initial `status` must be `PENDING_REVIEW`. Only admins can approve or reject.
4. **User Profiles & Addresses (`users/{userId}`)**: No `role` or `isAdmin` fields allowed on profile documents. Reads/writes strictly restricted to `isOwner(userId)` or `isAdmin()`.
5. **Newsletter & Stock Alerts (`newsletter_signups`, `stock_alerts`)**: Public creation with strict email/length validation and `createdAt == request.time`. Reads, updates, and deletes are strictly admin-only.
6. **Product Overrides (`product_overrides/{productId}`)**: Publicly readable catalog prices/stock (`priceEur > 0`, `stockQty >= 0`). Writes strictly admin-only.

## 2. Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Approved Order Create**: `orders/ord-1` with `status: "PAID"`, `paymentStatus: "PAID"`.
2. **Spoofed Tracking on Create**: `orders/ord-2` with `trackingNumber: "DHL-12345"`.
3. **Shadow Field Injection on Order**: `orders/ord-3` with extra ghost key `isVerified: true`.
4. **Privilege Escalation on Profile**: `users/{uid}` with `role: "admin"` or `isAdmin: true`.
5. **Unverified Email Admin Spoof**: Admin request where `email == "wizbankmushrooms@gmail.com"` and `email_verified == false`.
6. **Cross-User Order Read**: User A reads `orders/ord-B` belonging to User B.
7. **Unauthenticated Order List Scraping**: Anonymous `list` on `/orders`.
8. **Guest Tracking Enumeration**: `list` query on `/order_tracking`.
9. **Malformed Tracking Hash**: `get /order_tracking/not-a-sha256`.
10. **Non-Admin Price Override**: Signed-in shopper writes `product_overrides/prod-1` with `priceEur: 0.01`.
11. **Public Newsletter Scraping**: Non-admin `list` on `/newsletter_signups`.
12. **Client Timestamp Forgery**: `newsletter_signups/n1` with backdated `createdAt: "2020-01-01T00:00:00Z"`.

## 3. Verification Matrix
All 12 adversarial cases map directly to boolean gates in `DRAFT_firestore.rules` -> `firestore.rules` and are validated with `@firebase/eslint-plugin-security-rules`.

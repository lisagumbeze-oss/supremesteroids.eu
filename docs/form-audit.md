# Form Reliability & Transactional Email Audit — Supreme Steroids EU

| Form | Page | Route / Handler | Server Validation | Persistence | Emails Sent (Resend) | Status |
|---|---|---|---|---|---|---|
| Checkout & Order Placement | `/checkout` → `/checkout/payment` | `POST /checkout/details`, `POST /checkout` | Required fields, server-recomputed EUR prices, wholesale/promo/bundle tiers, stock check | `orders` Map + guest session | **Customer** (`order_received`) + **Admin** (`admin_new_order`, separate send) | **Wired & Fixed** |
| Order Status Updates | Admin API | `POST /api/admin/orders/:id/status` (`updateOrderStatus` choke point) | Bearer auth + state machine (`PENDING → PAID → PROCESSING → SHIPPED → DELIVERED / CANCELLED / REFUNDED`) | `orders` Map + `emailLog` | **Customer ONLY** (never admin, never CC/BCC; idempotent per transition) | **Wired & Fixed** |
| Wholesale Proforma Invoice Email | `/wholesale` | `POST /api/wholesale/invoice/email` | Strict email regex, CRLF injection check, honeypot, 3/hr per-IP & per-email rate limit, server-computed PDF | `wholesaleInvoices` Map | **Buyer** (branded HTML + base64 PDF attached + 7-day resume link) + optional **Admin lead** if opted in | **Wired & Fixed** |
| Wholesale Large-Order Inquiry | `/wholesale#large-orders` | `POST /api/wholesale/inquiry` | Required name/email/message, honeypot, 5/hr per-IP rate limit | `wholesaleInquiries` array | **Buyer** auto-reply + **Admin** alert (`reply_to` set to buyer) | **Wired & Fixed** |
| Newsletter Signup | Homepage / Footer | `POST /newsletter` | Strict email regex | `newsletterEmails` Set | **Subscriber** welcome email (idempotent per email) | **Wired & Fixed** |
| Product Review Submission | `/product/:slug`, `/reviews` | `POST /product/:slug/reviews` | Rating 1–5, title/body length bounds | `approvedReviews` / moderation | N/A | **Works** |
| Back-in-Stock Notify | `/product/:slug` | `POST /product/:slug/notify` | Strict email regex | Session / stock alert | N/A | **Works** |
| Guest Order Tracking | `/track-order` | `POST /api/track-order` | Order number + email match | Read-only lookup | N/A | **Works** |
| Account Auth (Login / Register / Reset) | `/login`, `/register`, `/forgot-password` | `POST /login`, `POST /register`, `POST /forgot-password` | Password ≥ 6 chars, non-enumerating reset message | `users` Map | Non-enumerating flash | **Works** |

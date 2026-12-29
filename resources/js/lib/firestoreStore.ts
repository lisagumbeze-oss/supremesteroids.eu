import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, OperationType, auth, db, handleFirestoreError } from '@/lib/firebase';
import { getCurrentLocale } from '@/lib/i18n';

export type OrderStatus = 'PENDING_PAYMENT' | 'PAID' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'REJECTED';

export type PersistedOrder = {
  id: string;
  orderNumber: string;
  trackingHash: string;
  userId: string | null;
  email: string;
  status: OrderStatus;
  statusLabel: string;
  paymentMethod: 'BANK_TRANSFER' | 'CRYPTOCURRENCY';
  paymentMethodLabel: string;
  paymentStatus: PaymentStatus;
  paymentStatusLabel: string;
  cryptoNetwork?: string | null;
  subtotalAmount: string;
  discountAmount: string;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
  currency: 'EUR';
  shippingMethod: string;
  shippingMethodCode: string;
  destinationCity: string;
  destinationCountry: string;
  itemsCount: number;
  items: Array<{
    name: string;
    sku: string;
    variantName: string | null;
    quantity: number;
    lineTotal: string;
  }>;
  proofFilename?: string | null;
  proofNote?: string | null;
  trackingCarrier?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  estimatedDelivery?: string | null;
  trackingMessage: string;
  adminNote?: string | null;
  createdAt?: { seconds: number } | string | null;
  updatedAt?: { seconds: number } | string | null;
};

export type PersistedTrackingProjection = {
  orderNumber: string;
  placedAtIso: string;
  status: OrderStatus;
  statusLabel: string;
  paymentStatusLabel: string;
  paymentMethodLabel: string;
  shippingMethod: string;
  destination: string;
  currency: 'EUR';
  totalAmount: string;
  itemsCount: number;
  items: Array<{
    name: string;
    sku: string;
    variantName: string | null;
    quantity: number;
    lineTotal: string;
  }>;
  trackingCarrier?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  estimatedDelivery?: string | null;
  trackingMessage: string;
};

export type PersistedPaymentProof = {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string | null;
  email: string;
  method: 'BANK_TRANSFER' | 'CRYPTOCURRENCY';
  reference?: string | null;
  txHash?: string | null;
  filename?: string | null;
  note?: string | null;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  adminNote?: string | null;
  createdAt?: { seconds: number } | null;
  updatedAt?: { seconds: number } | null;
};

export type PersistedNewsletterSignup = {
  id: string;
  email: string;
  locale: string;
  source: string;
  createdAt?: { seconds: number } | null;
};

export type PersistedStockAlert = {
  id: string;
  email: string;
  productSlug: string;
  productName: string;
  createdAt?: { seconds: number } | null;
};

export type PersistedProductOverride = {
  productId: string;
  slug: string;
  name: string;
  priceEur: number;
  compareAtPriceEur?: number | null;
  stockQty: number;
  updatedBy: string;
  updatedAt?: { seconds: number } | null;
};

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `doc-${Date.now()}`;
}

export async function computeTrackingHash(orderNumber: string, email: string): Promise<string> {
  const normalized = `${orderNumber.trim().toUpperCase()}:${email.trim().toLowerCase()}`;
  const data = new TextEncoder().encode(normalized);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isAdminEmail(email?: string | null, emailVerified?: boolean | null): boolean {
  return Boolean(emailVerified && email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

/** Persist a newly placed order + non-PII SHA-256 tracking projection atomically. */
export async function persistPlacedOrderToFirestore(input: {
  id: string;
  orderNumber: string;
  email: string;
  placedAtIso: string;
  paymentMethod: 'BANK_TRANSFER' | 'CRYPTOCURRENCY';
  paymentMethodLabel: string;
  cryptoNetwork?: string | null;
  subtotalAmount: string;
  discountAmount: string;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
  shippingMethod: string;
  shippingMethodCode: string;
  destinationCity: string;
  destinationCountry: string;
  items: Array<{
    name: string;
    sku: string;
    variantName?: string | null;
    quantity: number;
    lineTotal: string;
  }>;
}): Promise<string> {
  const safeOrderId = sanitizeId(input.id);
  const normalizedEmail = input.email.trim().toLowerCase().slice(0, 120);
  const normalizedOrderNumber = input.orderNumber.trim().toUpperCase().slice(0, 40);
  const country = (input.destinationCountry || 'NL').trim().toUpperCase().slice(0, 2);
  const city = (input.destinationCity || 'Amsterdam').trim().slice(0, 100);
  const trackingHash = await computeTrackingHash(normalizedOrderNumber, normalizedEmail);
  const boundedItems = input.items.slice(0, 50).map((item) => ({
    name: item.name.slice(0, 180),
    sku: (item.sku || 'SKU').slice(0, 60),
    variantName: item.variantName ? item.variantName.slice(0, 100) : null,
    quantity: Math.max(1, Math.min(500, Math.round(item.quantity))),
    lineTotal: String(item.lineTotal).slice(0, 20),
  }));
  const itemsCount = Math.min(500, Math.max(1, boundedItems.reduce((sum, i) => sum + i.quantity, 0)));
  const uid = auth.currentUser?.uid ?? null;
  const trackingMessage = 'Tracking details appear once your parcel leaves our Amsterdam EU hub.';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', safeOrderId), {
      orderNumber: normalizedOrderNumber,
      trackingHash,
      userId: uid,
      email: normalizedEmail,
      status: 'PENDING_PAYMENT',
      statusLabel: 'Awaiting payment',
      paymentMethod: input.paymentMethod,
      paymentMethodLabel: input.paymentMethodLabel.slice(0, 80),
      paymentStatus: 'PENDING',
      paymentStatusLabel: 'Payment pending verification',
      cryptoNetwork: input.cryptoNetwork ? input.cryptoNetwork.slice(0, 20) : null,
      subtotalAmount: String(input.subtotalAmount).slice(0, 20),
      discountAmount: String(input.discountAmount).slice(0, 20),
      shippingAmount: String(input.shippingAmount).slice(0, 20),
      taxAmount: String(input.taxAmount).slice(0, 20),
      totalAmount: String(input.totalAmount).slice(0, 20),
      currency: 'EUR',
      shippingMethod: input.shippingMethod.slice(0, 120),
      shippingMethodCode: input.shippingMethodCode.slice(0, 40),
      destinationCity: city,
      destinationCountry: /^[A-Z]{2}$/.test(country) ? country : 'NL',
      itemsCount,
      items: boundedItems,
      trackingMessage,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'order_tracking', trackingHash), {
      orderNumber: normalizedOrderNumber,
      placedAtIso: input.placedAtIso.slice(0, 40),
      status: 'PENDING_PAYMENT',
      statusLabel: 'Awaiting payment',
      paymentStatusLabel: 'Payment pending verification',
      paymentMethodLabel: input.paymentMethodLabel.slice(0, 80),
      shippingMethod: input.shippingMethod.slice(0, 120),
      destination: [city, country].filter(Boolean).join(', ').slice(0, 120),
      currency: 'EUR',
      totalAmount: String(input.totalAmount).slice(0, 20),
      itemsCount,
      items: boundedItems,
      trackingMessage,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return trackingHash;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${safeOrderId}`);
  }
}

/** Public zero-PII guest tracking lookup keyed by SHA-256(ORDER_NUMBER:email). */
export async function lookupGuestTrackingInFirestore(
  orderNumber: string,
  email: string,
): Promise<PersistedTrackingProjection | null> {
  const hash = await computeTrackingHash(orderNumber, email);
  const path = `order_tracking/${hash}`;
  try {
    const snap = await getDoc(doc(db, 'order_tracking', hash));
    if (!snap.exists()) return null;
    return snap.data() as PersistedTrackingProjection;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/** Persist payment proof metadata (no base64 blobs) to Firestore for admin review. */
export async function persistPaymentProofToFirestore(input: {
  orderId: string;
  orderNumber: string;
  email: string;
  method: 'BANK_TRANSFER' | 'CRYPTOCURRENCY';
  reference?: string | null;
  txHash?: string | null;
  filename?: string | null;
  note?: string | null;
}): Promise<string> {
  const proofId = sanitizeId(`proof-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const path = `payment_proofs/${proofId}`;
  try {
    await setDoc(doc(db, 'payment_proofs', proofId), {
      orderId: sanitizeId(input.orderId),
      orderNumber: input.orderNumber.trim().toUpperCase().slice(0, 40),
      userId: auth.currentUser?.uid ?? null,
      email: input.email.trim().toLowerCase().slice(0, 120),
      method: input.method,
      reference: input.reference ? input.reference.trim().slice(0, 160) : null,
      txHash: input.txHash ? input.txHash.trim().slice(0, 160) : null,
      filename: input.filename ? input.filename.trim().slice(0, 160) : null,
      note: input.note ? input.note.trim().slice(0, 500) : null,
      status: 'PENDING_REVIEW',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return proofId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Persist newsletter signup to Firestore (public create, admin read). */
export async function persistNewsletterSignup(email: string, source = 'storefront'): Promise<void> {
  const normalized = email.trim().toLowerCase().slice(0, 120);
  const safeId = sanitizeId(`nl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const path = `newsletter_signups/${safeId}`;
  try {
    await setDoc(doc(db, 'newsletter_signups', safeId), {
      email: normalized,
      locale: getCurrentLocale(),
      source: source.slice(0, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Persist back-in-stock email alert to Firestore (public create, admin read). */
export async function persistStockAlert(
  email: string,
  productSlug: string,
  productName: string,
): Promise<void> {
  const normalized = email.trim().toLowerCase().slice(0, 120);
  const safeId = sanitizeId(`sa-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const path = `stock_alerts/${safeId}`;
  try {
    await setDoc(doc(db, 'stock_alerts', safeId), {
      email: normalized,
      productSlug: productSlug.slice(0, 180),
      productName: productName.slice(0, 200),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Sync signed-in Firebase customer profile to Firestore (no privilege fields). */
export async function syncCustomerProfile(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        name: (user.displayName || user.email.split('@')[0] || 'Customer').slice(0, 120),
        email: user.email.toLowerCase().slice(0, 120),
        phone: user.phoneNumber ? user.phoneNumber.slice(0, 40) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', user.uid), {
        name: (user.displayName || snap.data().name || 'Customer').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/** Fetch public live EUR price & stock overrides from Firestore. */
export async function fetchPublicProductOverrides(): Promise<PersistedProductOverride[]> {
  try {
    const snap = await getDocs(query(collection(db, 'product_overrides'), limit(200)));
    return snap.docs.map((d) => d.data() as PersistedProductOverride);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'product_overrides');
  }
}

// ---------- Admin Dashboard Operations (require verified admin auth) ----------
export async function fetchAdminOrders(maxDocs = 100): Promise<PersistedOrder[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(maxDocs)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersistedOrder, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAdminPaymentProofs(maxDocs = 100): Promise<PersistedPaymentProof[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'payment_proofs'), orderBy('createdAt', 'desc'), limit(maxDocs)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersistedPaymentProof, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payment_proofs');
  }
}

export async function fetchAdminNewsletterSignups(maxDocs = 100): Promise<PersistedNewsletterSignup[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'newsletter_signups'), orderBy('createdAt', 'desc'), limit(maxDocs)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersistedNewsletterSignup, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'newsletter_signups');
  }
}

export async function fetchAdminStockAlerts(maxDocs = 100): Promise<PersistedStockAlert[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'stock_alerts'), orderBy('createdAt', 'desc'), limit(maxDocs)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersistedStockAlert, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stock_alerts');
  }
}

export async function fetchCustomerOrders(): Promise<PersistedOrder[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(50)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersistedOrder, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function adminApproveOrRejectPayment(
  order: PersistedOrder,
  decision: 'PAID' | 'REJECTED',
  proofId?: string | null,
  adminNote?: string,
): Promise<void> {
  const status: OrderStatus = decision === 'PAID' ? (order.trackingNumber ? 'DISPATCHED' : 'PAID') : 'PENDING_PAYMENT';
  const statusLabel =
    decision === 'PAID'
      ? order.trackingNumber
        ? 'Dispatched across EU'
        : 'Payment approved · Preparing dispatch'
      : 'Payment requires attention';
  const paymentStatusLabel =
    decision === 'PAID' ? 'Payment approved' : 'Payment rejected — contact support';
  const trackingMessage =
    decision === 'PAID'
      ? order.trackingNumber
        ? `Dispatched via ${order.trackingCarrier || 'EU Courier'}.`
        : 'Payment confirmed. Your parcel is being prepared at our Amsterdam EU hub.'
      : 'Payment could not be verified yet. Please contact support with your order reference.';

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status,
      statusLabel,
      paymentStatus: decision,
      paymentStatusLabel,
      trackingMessage,
      adminNote: adminNote ? adminNote.trim().slice(0, 500) : order.adminNote ?? null,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'order_tracking', order.trackingHash), {
      status,
      statusLabel,
      paymentStatusLabel,
      trackingMessage,
      updatedAt: serverTimestamp(),
    });
    if (proofId) {
      batch.update(doc(db, 'payment_proofs', proofId), {
        status: decision === 'PAID' ? 'APPROVED' : 'REJECTED',
        adminNote: adminNote ? adminNote.trim().slice(0, 500) : null,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function adminPostTracking(
  order: PersistedOrder,
  tracking: {
    carrier: string;
    trackingNumber: string;
    trackingUrl?: string;
    estimatedDelivery?: string;
  },
): Promise<void> {
  const carrier = tracking.carrier.trim().slice(0, 80);
  const trackingNumber = tracking.trackingNumber.trim().slice(0, 100);
  const rawUrl = (tracking.trackingUrl || '').trim();
  const safeUrl = rawUrl && /^https:\/\//i.test(rawUrl) ? rawUrl.slice(0, 300) : null;
  const estimatedDelivery = (tracking.estimatedDelivery || '').trim().slice(0, 80) || null;
  const trackingMessage = `Dispatched via ${carrier || 'European tracked courier'}. Tracking number ${trackingNumber}.`.slice(
    0,
    240,
  );

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: 'DISPATCHED',
      statusLabel: 'Dispatched across EU',
      trackingCarrier: carrier || null,
      trackingNumber,
      trackingUrl: safeUrl,
      estimatedDelivery,
      trackingMessage,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'order_tracking', order.trackingHash), {
      status: 'DISPATCHED',
      statusLabel: 'Dispatched across EU',
      trackingCarrier: carrier || null,
      trackingNumber,
      trackingUrl: safeUrl,
      estimatedDelivery,
      trackingMessage,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function adminSaveProductOverride(input: {
  productId: string;
  slug: string;
  name: string;
  priceEur: number;
  compareAtPriceEur?: number | null;
  stockQty: number;
}): Promise<PersistedProductOverride> {
  const id = sanitizeId(input.productId);
  const updatedBy = (auth.currentUser?.email || ADMIN_EMAIL).slice(0, 120);
  const priceEur = Math.max(0.01, Math.min(99999, Math.round(input.priceEur * 100) / 100));
  const compareAtPriceEur =
    input.compareAtPriceEur && Number.isFinite(input.compareAtPriceEur) && input.compareAtPriceEur > 0
      ? Math.max(0.01, Math.min(99999, Math.round(input.compareAtPriceEur * 100) / 100))
      : null;
  const stockQty = Math.max(0, Math.min(100000, Math.round(input.stockQty)));

  try {
    await setDoc(doc(db, 'product_overrides', id), {
      productId: id,
      slug: input.slug.slice(0, 180),
      name: input.name.slice(0, 200),
      priceEur,
      compareAtPriceEur,
      stockQty,
      updatedBy,
      updatedAt: serverTimestamp(),
    });
    return {
      productId: id,
      slug: input.slug,
      name: input.name,
      priceEur,
      compareAtPriceEur,
      stockQty,
      updatedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `product_overrides/${id}`);
  }
}

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type PersistedProductReview = {
  id: string;
  productSlug: string;
  productName: string;
  rating: number;
  title: string;
  body: string;
  displayName: string;
  region?: string | null;
  orderRefSubmitted: boolean;
  verifiedPurchase: boolean;
  status: ReviewStatus;
  adminNote?: string | null;
  createdAt?: { seconds: number } | string | null;
  updatedAt?: { seconds: number } | string | null;
};

/** Persist a new zero-PII review submission (always starts PENDING & unverified per rules). */
export async function persistProductReviewSubmission(input: {
  productSlug: string;
  productName: string;
  rating: number;
  title: string;
  body: string;
  displayName: string;
  region?: string | null;
  orderRefSubmitted?: boolean;
}): Promise<string> {
  const reviewId = sanitizeId(`rev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const path = `product_reviews/${reviewId}`;
  const clampedRating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));
  const title = input.title.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 1200);
  const displayName = input.displayName.trim().slice(0, 80);
  const region = input.region ? input.region.trim().slice(0, 80) : null;

  try {
    await setDoc(doc(db, 'product_reviews', reviewId), {
      productSlug: input.productSlug.trim().slice(0, 180),
      productName: input.productName.trim().slice(0, 200),
      rating: clampedRating,
      title: title.length >= 3 ? title : 'Customer review',
      body,
      displayName: displayName.length >= 2 ? displayName : 'EU Customer',
      region: region || null,
      orderRefSubmitted: Boolean(input.orderRefSubmitted),
      verifiedPurchase: false,
      status: 'PENDING',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reviewId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Public list of APPROVED product reviews (optional filter by productSlug). */
export async function fetchApprovedReviews(
  productSlug?: string,
  maxDocs = 100,
): Promise<PersistedProductReview[]> {
  try {
    const constraints = productSlug
      ? [where('status', '==', 'APPROVED'), where('productSlug', '==', productSlug), limit(maxDocs)]
      : [where('status', '==', 'APPROVED'), limit(maxDocs)];
    const snap = await getDocs(query(collection(db, 'product_reviews'), ...constraints));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PersistedProductReview, 'id'>) }))
      .sort((a, b) => {
        const ta = typeof a.createdAt === 'object' && a.createdAt ? a.createdAt.seconds : 0;
        const tb = typeof b.createdAt === 'object' && b.createdAt ? b.createdAt.seconds : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'product_reviews');
  }
}

/** Admin-only list of all review submissions across moderation statuses. */
export async function fetchAdminReviews(maxDocs = 100): Promise<PersistedProductReview[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'product_reviews'), orderBy('createdAt', 'desc'), limit(maxDocs)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersistedProductReview, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'product_reviews');
  }
}

/** Admin-only moderation update (approve with optional verified purchase flag, or reject). */
export async function adminModerateReview(
  reviewId: string,
  decision: { status: 'APPROVED' | 'REJECTED'; verifiedPurchase: boolean; adminNote?: string },
): Promise<void> {
  const safeId = sanitizeId(reviewId);
  const path = `product_reviews/${safeId}`;
  try {
    await updateDoc(doc(db, 'product_reviews', safeId), {
      status: decision.status,
      verifiedPurchase: decision.status === 'APPROVED' ? Boolean(decision.verifiedPurchase) : false,
      adminNote: decision.adminNote ? decision.adminNote.trim().slice(0, 300) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}


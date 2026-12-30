import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  ExternalLink,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminAnalyticsCharts } from '@/components/admin/AdminAnalyticsCharts';
import { OrderUpdateComposer } from '@/components/admin/OrderUpdateComposer';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ADMIN_EMAIL, auth, signInWithGoogle, signOutFirebase } from '@/lib/firebase';
import {
  adminApproveOrRejectPayment,
  adminModerateReview,
  adminPostTracking,
  adminSaveProductOverride,
  fetchAdminNewsletterSignups,
  fetchAdminOrders,
  fetchAdminPaymentProofs,
  fetchAdminReviews,
  fetchAdminStockAlerts,
  fetchPublicProductOverrides,
  isAdminEmail,
  type PersistedNewsletterSignup,
  type PersistedOrder,
  type PersistedPaymentProof,
  type PersistedProductOverride,
  type PersistedProductReview,
  type PersistedStockAlert,
} from '@/lib/firestoreStore';
import { formatMoney } from '@/lib/money';
import type { SeoProps } from '@/types';
import StorefrontLayout from '../../Layouts/StorefrontLayout';

type CatalogRow = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  brand: string | null;
  category: string | null;
  price_eur: number;
  compare_at_price_eur: number | null;
  stock_qty: number;
};

type TabKey = 'analytics' | 'orders' | 'proofs' | 'reviews' | 'pricing' | 'subscribers' | 'blog';

type BlogCalendarEntry = {
  id: string;
  week?: number;
  publishAt?: string;
  keyword?: string;
  contentType?: string;
  workingTitle?: string;
  slug?: string;
  angle?: string;
  status?: string;
  url?: string | null;
};

function formatTimestamp(ts?: { seconds: number } | string | null): string {
  if (!ts) return '—';
  const date = typeof ts === 'string' ? new Date(ts) : new Date(ts.seconds * 1000);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function AdminDashboard({
  catalogProducts = [],
  seo,
}: {
  catalogProducts?: CatalogRow[];
  seo?: SeoProps;
}) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [adminSession, setAdminSession] = useState<{ email: string; token: string } | null>(null);
  const [loginEmail, setLoginEmail] = useState(ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('analytics');

  const [orders, setOrders] = useState<PersistedOrder[]>([]);
  const [proofs, setProofs] = useState<PersistedPaymentProof[]>([]);
  const [signups, setSignups] = useState<PersistedNewsletterSignup[]>([]);
  const [alerts, setAlerts] = useState<PersistedStockAlert[]>([]);
  const [reviews, setReviews] = useState<PersistedProductReview[]>([]);
  const [overridesMap, setOverridesMap] = useState<Record<string, PersistedProductOverride>>({});
  const [blogConfig, setBlogConfig] = useState<{ requireApproval?: boolean; schedule?: string }>({});
  const [blogEntries, setBlogEntries] = useState<BlogCalendarEntry[]>([]);
  const [blogPostsCount, setBlogPostsCount] = useState(0);

  const [loadingData, setLoadingData] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | 'PENDING_PAYMENT' | 'PAID' | 'DISPATCHED'>('ALL');
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [updateComposerOrder, setUpdateComposerOrder] = useState<PersistedOrder | null>(null);
  const [trackingForm, setTrackingForm] = useState({
    carrier: 'DHL Express EU',
    trackingNumber: '',
    trackingUrl: '',
    estimatedDelivery: '2–4 business days',
  });

  const [priceSearch, setPriceSearch] = useState('');
  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { priceEur: string; compareAt: string; stockQty: string }>
  >({});

  const activeAdminEmail = adminSession?.email || user?.email || null;
  const isAuthorized = Boolean(adminSession) || isAdminEmail(user?.email, user?.emailVerified);

  useEffect(() => {
    let active = true;
    void fetch('/api/admin/session', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { authenticated?: boolean; email?: string; token?: string } | null) => {
        if (active && data?.authenticated && data.email && data.token) {
          setAdminSession({ email: data.email, token: data.token });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const loadAll = async () => {
    if (!isAuthorized) return;
    setLoadingData(true);
    setBanner(null);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin/dashboard-data', {
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Unable to load admin dashboard data (${res.status}).`);
      }
      const data = (await res.json()) as {
        orders?: PersistedOrder[];
        proofs?: PersistedPaymentProof[];
        signups?: PersistedNewsletterSignup[];
        alerts?: PersistedStockAlert[];
        reviews?: PersistedReview[];
        overrides?: PersistedProductOverride[];
      };
      setOrders(data.orders ?? []);
      setProofs(data.proofs ?? []);
      setSignups(data.signups ?? []);
      setAlerts(data.alerts ?? []);
      setReviews(data.reviews ?? []);
      const map: Record<string, PersistedProductOverride> = {};
      for (const item of data.overrides ?? []) {
        map[item.productId] = item;
      }
      setOverridesMap(map);

      // Load Auto-Blog calendar & approval settings
      const blogRes = await fetch('/api/admin/blog-calendar', {
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      }).catch(() => null);
      if (blogRes && blogRes.ok) {
        const blogData = (await blogRes.json()) as {
          config?: { requireApproval?: boolean; schedule?: string };
          calendar?: { schedule?: string; entries?: BlogCalendarEntry[] };
          publishedAutoPosts?: number;
        };
        setBlogConfig({
          requireApproval: Boolean(blogData.config?.requireApproval),
          schedule: blogData.calendar?.schedule || 'Monday, Wednesday, Friday · 09:00 CET',
        });
        setBlogEntries(blogData.calendar?.entries ?? []);
        setBlogPostsCount(blogData.publishedAutoPosts ?? 0);
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load admin records.',
      });
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authReady && isAuthorized) {
      void loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAuthorized]);

  const getAdminToken = async (): Promise<string | undefined> => {
    if (adminSession?.token) return adminSession.token;
    return user?.getIdToken();
  };

  const handlePasswordSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setSigningIn(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; email?: string; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.email || !data.token) {
        setBanner({ type: 'error', message: data.error || 'Invalid administrator email or password.' });
        return;
      }
      setAdminSession({ email: data.email, token: data.token });
      setLoginPassword('');
    } catch {
      setBanner({ type: 'error', message: 'Unable to reach admin authentication server.' });
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
    } catch {
      // Ignore
    }
    setAdminSession(null);
    if (user) {
      await signOutFirebase().catch(() => {});
    }
  };

  const syncServerOrder = async (payload: Record<string, unknown>) => {
    const token = await getAdminToken();
    const res = await fetch('/api/admin/order-sync', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      throw new Error(errBody.message || errBody.error || `Order update failed (${res.status}).`);
    }
  };

  const handlePaymentDecision = async (
    order: PersistedOrder,
    decision: 'PAID' | 'REJECTED',
    proofId?: string | null,
  ) => {
    setBusyId(proofId || order.id);
    setBanner(null);
    try {
      await syncServerOrder({
        order_id: order.id,
        status: decision === 'PAID' ? (order.trackingNumber ? 'DISPATCHED' : 'PAID') : 'PENDING_PAYMENT',
        status_label:
          decision === 'PAID'
            ? order.trackingNumber
              ? 'Dispatched across EU'
              : 'Payment approved · Preparing dispatch'
            : 'Payment requires attention',
        payment_status: decision,
        payment_status_label: decision === 'PAID' ? 'Payment approved' : 'Payment rejected — contact support',
      });
      setBanner({
        type: 'success',
        message: `Order ${order.orderNumber} marked ${decision === 'PAID' ? 'paid & approved' : 'rejected'}.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not update payment status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveTracking = async (order: PersistedOrder) => {
    if (!trackingForm.trackingNumber.trim()) {
      setBanner({ type: 'error', message: 'Please enter a courier tracking number.' });
      return;
    }
    setBusyId(order.id);
    setBanner(null);
    try {
      await syncServerOrder({
        order_id: order.id,
        status: 'DISPATCHED',
        status_label: 'Dispatched across EU',
        tracking_carrier: trackingForm.carrier,
        tracking_number: trackingForm.trackingNumber.trim(),
        tracking_url: trackingForm.trackingUrl.trim() || null,
        estimated_delivery: trackingForm.estimatedDelivery.trim() || null,
      });
      setTrackingOrderId(null);
      setTrackingForm({
        carrier: 'DHL Express EU',
        trackingNumber: '',
        trackingUrl: '',
        estimatedDelivery: '2–4 business days',
      });
      setBanner({
        type: 'success',
        message: `Tracking posted for ${order.orderNumber}. Customers can view it immediately on /track-order.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to save tracking number.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePrice = async (prod: CatalogRow) => {
    const existingOv = overridesMap[prod.id];
    const draft = priceDrafts[prod.id] ?? {
      priceEur: String(existingOv?.priceEur ?? prod.price_eur),
      compareAt: String(existingOv?.compareAtPriceEur ?? prod.compare_at_price_eur ?? ''),
      stockQty: String(existingOv?.stockQty ?? prod.stock_qty),
    };
    const priceEur = Number(draft.priceEur);
    const compareAt = draft.compareAt.trim() === '' ? null : Number(draft.compareAt);
    const stockQty = Number(draft.stockQty);

    if (!Number.isFinite(priceEur) || priceEur <= 0 || !Number.isFinite(stockQty) || stockQty < 0) {
      setBanner({ type: 'error', message: `Enter a valid EUR price and stock quantity for ${prod.name}.` });
      return;
    }

    setBusyId(prod.id);
    setBanner(null);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin/catalog-override', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          product_id: prod.id,
          price_eur: priceEur,
          compare_at_price_eur: compareAt,
          stock_qty: stockQty,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(errBody.message || errBody.error || `Failed to save price override (${res.status}).`);
      }

      const saved: PersistedProductOverride = {
        productId: prod.id,
        slug: prod.slug,
        name: prod.name,
        priceEur,
        compareAtPriceEur: compareAt,
        stockQty: Math.round(stockQty),
      };
      setOverridesMap((prev) => ({ ...prev, [prod.id]: saved }));
      setBanner({
        type: 'success',
        message: `Updated ${prod.name} to €${saved.priceEur.toFixed(2)} (stock: ${saved.stockQty}). Saved to Neon PostgreSQL.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to save price override.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateReview = async (
    review: PersistedProductReview,
    status: 'APPROVED' | 'REJECTED',
    verifiedPurchase: boolean,
  ) => {
    setBusyId(review.id);
    setBanner(null);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin/review-sync', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          id: review.id,
          status,
          product_slug: review.productSlug,
          product_name: review.productName,
          rating: review.rating,
          title: review.title,
          body: review.body,
          display_name: review.displayName,
          region: review.region ?? '',
          verified_purchase: status === 'APPROVED' ? verifiedPurchase : false,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(errBody.message || errBody.error || `Unable to moderate review (${res.status}).`);
      }
      setBanner({
        type: 'success',
        message:
          status === 'APPROVED'
            ? `Review by ${review.displayName} approved${verifiedPurchase ? ' (Verified purchase)' : ''} and live on /reviews.`
            : `Review by ${review.displayName} rejected.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to moderate review.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleBlogAction = async (payload: Record<string, unknown>, busyKey: string) => {
    setBusyId(busyKey);
    setBanner(null);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin/blog/action', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Blog action failed (${res.status}).`);
      }
      setBanner({ type: 'success', message: data.message || 'Auto-blog updated.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', message: err instanceof Error ? err.message : 'Unable to update auto-blog.' });
    } finally {
      setBusyId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderStatusFilter !== 'ALL' && order.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.email.toLowerCase().includes(q) ||
        order.destinationCountry.toLowerCase().includes(q) ||
        (order.trackingNumber || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredCatalog = useMemo(() => {
    const q = priceSearch.trim().toLowerCase();
    const list = q
      ? catalogProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.brand || '').toLowerCase().includes(q),
        )
      : catalogProducts;
    return list.slice(0, 40);
  }, [catalogProducts, priceSearch]);

  const totalVolumeEur = useMemo(
    () => orders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0),
    [orders],
  );
  const pendingProofsCount = proofs.filter((p) => p.status === 'PENDING_REVIEW').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'PENDING').length;
  const openOrdersCount = orders.filter((o) => o.status === 'PENDING_PAYMENT').length;

  return (
    <StorefrontLayout seo={seo}>
      <ErrorBoundary>
        <div className="mx-auto max-w-6xl">
          <header className="mb-8 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Live Store Administration
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Supreme Steroids EU · Admin
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Backed by Neon PostgreSQL & server storage — approve SEPA/crypto payments, post EU tracking numbers, manage EUR pricing, and view signups.
              </p>
            </div>

            {activeAdminEmail ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                  <p className="font-semibold text-slate-900">{activeAdminEmail}</p>
                  <p className="text-[11px] text-slate-500">
                    {isAuthorized ? 'Verified admin' : 'Read-restricted account'}
                  </p>
                </div>
                {isAuthorized ? (
                  <button
                    type="button"
                    disabled={loadingData}
                    onClick={() => void loadAll()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-brand/40 hover:text-brand"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} aria-hidden="true" />
                    Refresh
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:text-rose-600"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : null}
          </header>

          {!authReady ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Checking administrator session…
            </div>
          ) : !activeAdminEmail ? (
            <form onSubmit={handlePasswordSignIn} className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-brand">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-center text-lg font-bold text-slate-900">Sign in to Admin Dashboard</h2>
              <p className="mt-1.5 text-center text-sm text-slate-600">
                Enter your administrator credentials to manage live orders, emails, and EUR pricing.
              </p>
              <div className="mt-6 space-y-3 text-left">
                <div>
                  <label htmlFor="admin-email" className="mb-1 block text-xs font-semibold text-slate-700">
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="field text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="admin-password" className="mb-1 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="field text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={signingIn}
                className="motion-press mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {signingIn ? 'Signing in…' : 'Sign in'}
              </button>
              {banner?.type === 'error' ? (
                <p className="mt-3 text-center text-xs text-rose-600" role="alert">{banner.message}</p>
              ) : null}
            </form>
          ) : !isAuthorized ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-amber-600" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold text-slate-900">Administrator access required</h2>
              <p className="mt-2 text-sm text-slate-600">
                Signed in as <span className="font-mono">{user.email}</span>. Only verified administrator accounts can view orders or modify EUR pricing.
              </p>
              <button
                type="button"
                onClick={() => void signOutFirebase()}
                className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-brand"
              >
                Switch account
              </button>
            </div>
          ) : (
            <>
              {banner ? (
                <div
                  role={banner.type === 'error' ? 'alert' : 'status'}
                  className={`mb-6 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                    banner.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  {banner.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  )}
                  <span>{banner.message}</span>
                </div>
              ) : null}

              <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Orders</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">{orders.length}</p>
                  <p className="text-xs text-slate-500">{openOrdersCount} awaiting payment</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pending proofs</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-brand">{pendingProofsCount}</p>
                  <p className="text-xs text-slate-500">{proofs.length} total submissions</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Volume (EUR)</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                    {formatMoney(totalVolumeEur, 'EUR')}
                  </p>
                  <p className="text-xs text-slate-500">Persisted store orders</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Leads</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {signups.length + alerts.length}
                  </p>
                  <p className="text-xs text-slate-500">
                    {signups.length} newsletter · {alerts.length} restock
                  </p>
                </div>
              </section>

              <div role="tablist" className="mb-6 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1.5">
                {[
                  { key: 'analytics' as const, label: 'Analytics (D3)', icon: BarChart3 },
                  { key: 'orders' as const, label: `Orders & Tracking (${orders.length})`, icon: Truck },
                  { key: 'proofs' as const, label: `Payment Proofs (${pendingProofsCount})`, icon: ClipboardCheck },
                  { key: 'reviews' as const, label: `Reviews (${pendingReviewsCount} pending)`, icon: MessageSquare },
                  { key: 'pricing' as const, label: `EUR Pricing (${Object.keys(overridesMap).length} edited)`, icon: DollarSign },
                  { key: 'subscribers' as const, label: `Signups & Alerts (${signups.length + alerts.length})`, icon: Mail },
                  { key: 'blog' as const, label: `Auto Blog (${blogEntries.length})`, icon: BookOpen },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.key)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                        active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'analytics' ? (
                <AdminAnalyticsCharts orders={orders} catalogProducts={catalogProducts} />
              ) : null}

              {activeTab === 'orders' ? (
                <section className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 max-w-md">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input
                        type="text"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder="Search SS- order, email, country, tracking…"
                        className="min-h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-brand focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['ALL', 'PENDING_PAYMENT', 'PAID', 'DISPATCHED'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setOrderStatusFilter(status)}
                          className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold ${
                            orderStatusFilter === status
                              ? 'border-brand bg-blue-50 text-brand'
                              : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {status === 'ALL'
                            ? 'All'
                            : status === 'PENDING_PAYMENT'
                              ? 'Awaiting'
                              : status === 'PAID'
                                ? 'Paid'
                                : 'Dispatched'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                      <Package className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                      No persisted orders match your filter yet. New checkout orders sync here automatically.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredOrders.map((order) => {
                        const isEditingTracking = trackingOrderId === order.id;
                        const busy = busyId === order.id;
                        return (
                          <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-base font-bold tabular-nums text-slate-900">
                                    {order.orderNumber}
                                  </span>
                                  <span
                                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                      order.status === 'DISPATCHED'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : order.paymentStatus === 'PAID'
                                          ? 'bg-blue-50 text-brand'
                                          : order.paymentStatus === 'REJECTED'
                                            ? 'bg-rose-50 text-rose-700'
                                            : 'bg-amber-50 text-amber-700'
                                    }`}
                                  >
                                    {order.statusLabel}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                  {order.email} · {order.destinationCity}, {order.destinationCountry} ·{' '}
                                  {order.paymentMethodLabel} · {formatTimestamp(order.createdAt)}
                                </p>
                              </div>
                              <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                                {formatMoney(order.totalAmount, order.currency)}
                              </p>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                              <span>{order.itemsCount} item(s)</span>
                              <span>·</span>
                              <span>{order.shippingMethod}</span>
                              {order.trackingNumber ? (
                                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                                  {order.trackingCarrier ? `${order.trackingCarrier}: ` : ''}
                                  {order.trackingNumber}
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                              {order.paymentStatus !== 'PAID' ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handlePaymentDecision(order, 'PAID')}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Approve payment
                                </button>
                              ) : null}
                              {order.paymentStatus === 'PENDING' ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handlePaymentDecision(order, 'REJECTED')}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                >
                                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  Reject
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingTracking) {
                                    setTrackingOrderId(null);
                                  } else {
                                    setTrackingOrderId(order.id);
                                    setTrackingForm({
                                      carrier: order.trackingCarrier || 'DHL Express EU',
                                      trackingNumber: order.trackingNumber || '',
                                      trackingUrl: order.trackingUrl || '',
                                      estimatedDelivery: order.estimatedDelivery || '2–4 business days',
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand/40 hover:text-brand"
                              >
                                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                                {order.trackingNumber ? 'Update tracking' : 'Post tracking'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setUpdateComposerOrder(order)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-blue-100"
                              >
                                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                                Send update to customer
                              </button>
                            </div>

                            {isEditingTracking ? (
                              <div className="mt-4 grid gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                                <input
                                  type="text"
                                  placeholder="Carrier (e.g. DHL Express EU)"
                                  value={trackingForm.carrier}
                                  onChange={(e) => setTrackingForm((f) => ({ ...f, carrier: e.target.value }))}
                                  className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                                />
                                <input
                                  type="text"
                                  placeholder="Tracking number"
                                  value={trackingForm.trackingNumber}
                                  onChange={(e) => setTrackingForm((f) => ({ ...f, trackingNumber: e.target.value }))}
                                  className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900"
                                />
                                <input
                                  type="url"
                                  placeholder="https:// tracking URL (optional)"
                                  value={trackingForm.trackingUrl}
                                  onChange={(e) => setTrackingForm((f) => ({ ...f, trackingUrl: e.target.value }))}
                                  className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                                />
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    placeholder="Est. delivery"
                                    value={trackingForm.estimatedDelivery}
                                    onChange={(e) => setTrackingForm((f) => ({ ...f, estimatedDelivery: e.target.value }))}
                                    className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                                  />
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleSaveTracking(order)}
                                    className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg bg-brand px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                                  >
                                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                    Save
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              ) : null}

              {activeTab === 'proofs' ? (
                <section className="space-y-3">
                  {proofs.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                      <ClipboardCheck className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                      No payment proofs submitted yet.
                    </div>
                  ) : (
                    proofs.map((proof) => {
                      const parentOrder = orders.find((o) => o.id === proof.orderId);
                      return (
                        <article key={proof.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-slate-900">
                                  {proof.orderNumber}
                                </span>
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                    proof.status === 'APPROVED'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : proof.status === 'REJECTED'
                                        ? 'bg-rose-50 text-rose-700'
                                        : 'bg-amber-50 text-amber-700'
                                  }`}
                                >
                                  {proof.status.replace('_', ' ')}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500">
                                {proof.email} · {proof.method} · {formatTimestamp(proof.createdAt)}
                              </p>
                              <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                                {proof.reference ? (
                                  <span>Ref: <strong className="font-mono">{proof.reference}</strong></span>
                                ) : null}
                                {proof.txHash ? (
                                  <span>TX: <strong className="font-mono break-all">{proof.txHash}</strong></span>
                                ) : null}
                                {proof.filename ? (
                                  <span>File: <strong>{proof.filename}</strong></span>
                                ) : null}
                                {proof.note ? <span>Note: {proof.note}</span> : null}
                              </dl>
                            </div>

                            {proof.status === 'PENDING_REVIEW' && parentOrder ? (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === proof.id}
                                  onClick={() => void handlePaymentDecision(parentOrder, 'PAID', proof.id)}
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === proof.id}
                                  onClick={() => void handlePaymentDecision(parentOrder, 'REJECTED', proof.id)}
                                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </article>
                      );
                    })
                  )}
                </section>
              ) : null}

              {activeTab === 'reviews' ? (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      Moderate customer review submissions. Approved reviews feed straight into <span className="font-mono">/reviews</span> and product pages.
                    </p>
                    <a
                      href="/reviews"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                    >
                      Open /reviews
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>

                  {reviews.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                      No customer review submissions in Firestore yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {reviews.map((rev) => (
                        <article
                          key={rev.id}
                          className={`rounded-2xl border bg-white p-5 ${
                            rev.status === 'PENDING' ? 'border-amber-200 bg-amber-50/20' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span
                                  className={`rounded-md px-2 py-0.5 font-semibold ${
                                    rev.status === 'APPROVED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : rev.status === 'REJECTED'
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {rev.status}
                                </span>
                                <span className="inline-flex items-center gap-0.5 font-mono font-bold text-slate-900">
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                                  {rev.rating}/5
                                </span>
                                {rev.verifiedPurchase ? (
                                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Verified
                                  </span>
                                ) : rev.orderRefSubmitted ? (
                                  <span className="inline-flex items-center gap-1 font-medium text-blue-700">
                                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                    Order ref submitted
                                  </span>
                                ) : null}
                                <span className="text-slate-400">· {formatTimestamp(rev.createdAt)}</span>
                              </div>

                              <h3 className="text-sm font-bold text-slate-900">{rev.title}</h3>
                              <p className="text-xs leading-relaxed text-slate-600">{rev.body}</p>
                              <p className="text-xs text-slate-500">
                                By <span className="font-semibold text-slate-700">{rev.displayName}</span>
                                {rev.region ? ` · ${rev.region}` : ''} ·{' '}
                                <a
                                  href={`/product/${rev.productSlug}`}
                                  className="font-semibold text-brand hover:underline"
                                >
                                  {rev.productName}
                                </a>
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={busyId === rev.id}
                                onClick={() => void handleModerateReview(rev, 'APPROVED', true)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Approve (Verified)
                              </button>
                              <button
                                type="button"
                                disabled={busyId === rev.id}
                                onClick={() => void handleModerateReview(rev, 'APPROVED', false)}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyId === rev.id}
                                onClick={() => void handleModerateReview(rev, 'REJECTED', false)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Reject
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              ) : null}

              {activeTab === 'pricing' ? (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input
                        type="text"
                        value={priceSearch}
                        onChange={(e) => setPriceSearch(e.target.value)}
                        placeholder="Search product name, SKU, or brand…"
                        className="min-h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-brand focus:outline-none"
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      Showing top {filteredCatalog.length} of {catalogProducts.length} SKUs. Edits persist in Firestore and apply live.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Product / SKU</th>
                          <th className="px-3 py-3">Price (EUR)</th>
                          <th className="px-3 py-3">Compare-at (EUR)</th>
                          <th className="px-3 py-3">Stock</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredCatalog.map((prod) => {
                          const ov = overridesMap[prod.id];
                          const draft = priceDrafts[prod.id] ?? {
                            priceEur: String(ov?.priceEur ?? prod.price_eur),
                            compareAt: String(ov?.compareAtPriceEur ?? prod.compare_at_price_eur ?? ''),
                            stockQty: String(ov?.stockQty ?? prod.stock_qty),
                          };
                          return (
                            <tr key={prod.id} className={ov ? 'bg-blue-50/30' : ''}>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-slate-900">{prod.name}</p>
                                <p className="font-mono text-[11px] text-slate-500">
                                  {prod.sku} {prod.brand ? `· ${prod.brand}` : ''}
                                  {ov ? ' · Overridden' : ''}
                                </p>
                              </td>
                              <td className="px-3 py-3">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  value={draft.priceEur}
                                  onChange={(e) =>
                                    setPriceDrafts((prev) => ({
                                      ...prev,
                                      [prod.id]: { ...draft, priceEur: e.target.value },
                                    }))
                                  }
                                  className="h-9 w-24 rounded-md border border-slate-200 bg-white px-2 font-mono tabular-nums text-slate-900"
                                />
                              </td>
                              <td className="px-3 py-3">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  placeholder="Optional"
                                  value={draft.compareAt}
                                  onChange={(e) =>
                                    setPriceDrafts((prev) => ({
                                      ...prev,
                                      [prod.id]: { ...draft, compareAt: e.target.value },
                                    }))
                                  }
                                  className="h-9 w-24 rounded-md border border-slate-200 bg-white px-2 font-mono tabular-nums text-slate-900"
                                />
                              </td>
                              <td className="px-3 py-3">
                                <input
                                  type="number"
                                  step="1"
                                  min="0"
                                  value={draft.stockQty}
                                  onChange={(e) =>
                                    setPriceDrafts((prev) => ({
                                      ...prev,
                                      [prod.id]: { ...draft, stockQty: e.target.value },
                                    }))
                                  }
                                  className="h-9 w-20 rounded-md border border-slate-200 bg-white px-2 font-mono tabular-nums text-slate-900"
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  disabled={busyId === prod.id}
                                  onClick={() => void handleSavePrice(prod)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                  {busyId === prod.id ? 'Saving…' : 'Save'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}

              {activeTab === 'subscribers' ? (
                <section className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Mail className="h-4 w-4 text-brand" aria-hidden="true" />
                      Newsletter Signups ({signups.length})
                    </h2>
                    {signups.length === 0 ? (
                      <p className="mt-4 text-xs text-slate-500">No newsletter signups recorded yet.</p>
                    ) : (
                      <ul className="mt-4 divide-y divide-slate-100 text-xs">
                        {signups.map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                            <span className="font-mono text-slate-900">{item.email}</span>
                            <span className="text-slate-500">
                              {item.locale.toUpperCase()} · {formatTimestamp(item.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Bell className="h-4 w-4 text-brand" aria-hidden="true" />
                      Back-in-Stock Alerts ({alerts.length})
                    </h2>
                    {alerts.length === 0 ? (
                      <p className="mt-4 text-xs text-slate-500">No restock alerts recorded yet.</p>
                    ) : (
                      <ul className="mt-4 divide-y divide-slate-100 text-xs">
                        {alerts.map((item) => (
                          <li key={item.id} className="py-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-medium text-slate-900">{item.email}</span>
                              <span className="text-slate-500">{formatTimestamp(item.createdAt)}</span>
                            </div>
                            <a
                              href={`/product/${item.productSlug}`}
                              className="mt-0.5 inline-flex items-center gap-1 text-brand hover:underline"
                            >
                              {item.productName}
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              ) : null}

              {activeTab === 'blog' ? (
                <section className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                        <BookOpen className="h-4 w-4 text-brand" aria-hidden="true" />
                        Auto Blog Engine · 12-Week EU Content Calendar
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {blogConfig.schedule || 'Monday, Wednesday, Friday · 09:00 CET'} · {blogEntries.length} queued topics · {blogPostsCount} auto-published
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          blogConfig.requireApproval
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {blogConfig.requireApproval ? 'Manual Approval Required' : 'Auto-Publish Active'}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === 'blog-toggle'}
                        onClick={() =>
                          void handleBlogAction(
                            { action: 'toggle_approval', requireApproval: !blogConfig.requireApproval },
                            'blog-toggle',
                          )
                        }
                        className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand disabled:opacity-60"
                      >
                        {blogConfig.requireApproval ? 'Switch to Auto-Publish' : 'Require Admin Approval'}
                      </button>
                      <a
                        href="/rss.xml"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        RSS Feed
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Scheduled Topics ({blogEntries.length})
                    </div>
                    <div className="divide-y divide-slate-100">
                      {blogEntries.map((entry) => {
                        const status = (entry.status || 'scheduled').toLowerCase();
                        return (
                          <div key={entry.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-mono font-semibold text-slate-500">
                                  Week {entry.week ?? '—'} · {entry.publishAt ?? 'TBD'}
                                </span>
                                <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold uppercase text-slate-600">
                                  {entry.contentType || 'guide'}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 font-semibold uppercase ${
                                    status === 'approved' || status === 'published'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : status === 'skipped'
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-blue-50 text-blue-700'
                                  }`}
                                >
                                  {status}
                                </span>
                              </div>
                              <p className="mt-1 text-sm font-bold text-slate-900">{entry.workingTitle || entry.slug}</p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                Keyword: <strong className="text-slate-700">{entry.keyword}</strong>
                                {entry.angle ? ` · ${entry.angle}` : ''}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {status !== 'approved' && status !== 'published' ? (
                                <button
                                  type="button"
                                  disabled={busyId === entry.id}
                                  onClick={() => void handleBlogAction({ action: 'approve_entry', id: entry.id }, entry.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Approve
                                </button>
                              ) : null}
                              {status !== 'skipped' && status !== 'published' ? (
                                <button
                                  type="button"
                                  disabled={busyId === entry.id}
                                  onClick={() => void handleBlogAction({ action: 'skip_entry', id: entry.id }, entry.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                                >
                                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  Skip
                                </button>
                              ) : null}
                              {status === 'skipped' ? (
                                <button
                                  type="button"
                                  disabled={busyId === entry.id}
                                  onClick={() => void handleBlogAction({ action: 'schedule_entry', id: entry.id }, entry.id)}
                                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                                >
                                  Re-queue
                                </button>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              ) : null}
            </>
          )}
        </div>
        <OrderUpdateComposer
          order={updateComposerOrder}
          open={Boolean(updateComposerOrder)}
          onClose={() => setUpdateComposerOrder(null)}
          getToken={getAdminToken}
          onSent={(msg) => setBanner({ type: 'success', message: msg })}
        />
      </ErrorBoundary>
    </StorefrontLayout>
  );
}

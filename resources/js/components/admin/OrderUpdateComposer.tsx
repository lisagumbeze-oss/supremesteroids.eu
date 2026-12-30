import { AlertTriangle, CheckCircle2, CreditCard, Eye, HelpCircle, Mail, MessageSquare, Paperclip, Send, Truck } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import type { PersistedOrder } from '@/lib/firestoreStore';

type UpdateType = 'payment' | 'tracking' | 'message' | 'request';

interface PreviewPayload {
  previewId: string;
  subject: string;
  recipient: string;
  recipientMasked: string;
  customerName: string;
  html: string;
  text: string;
  warnings: string[];
  bankDetailsMismatch: boolean;
  attachments: Array<{ filename: string; mimeType: string; sizeBytes: number }>;
}

interface TimelineEntry {
  id: string;
  source: 'manual' | 'automatic';
  actor: string;
  type: string;
  subject: string;
  recipientMasked: string;
  status: string;
  linkedStatusChange: string | null;
  createdAt: string;
  renderedHtml: string | null;
}

const UPDATE_CARDS: Array<{ type: UpdateType; label: string; desc: string; icon: typeof CreditCard }> = [
  { type: 'payment', label: 'Payment details', desc: 'Bank/SEPA instructions, reminder, or confirmation', icon: CreditCard },
  { type: 'tracking', label: 'Tracking & delivery', desc: 'Carrier, tracking number, ETA & dispatch update', icon: Truck },
  { type: 'message', label: 'Custom message', desc: 'Stock notes, substitutions, or direct customer update', icon: MessageSquare },
  { type: 'request', label: 'Request confirmation', desc: 'Ask customer to confirm address, phone, or choice', icon: HelpCircle },
];

const CARRIERS = ['DHL Express EU', 'PostNL Tracked', 'DPD Europe', 'GLS Europe', 'UPS Europe', 'Other'];

export function OrderUpdateComposer({
  order,
  open,
  onClose,
  getToken,
  onSent,
}: {
  order: PersistedOrder | null;
  open: boolean;
  onClose: () => void;
  getToken: () => Promise<string | undefined>;
  onSent?: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'compose' | 'timeline'>('compose');
  const [step, setStep] = useState<'type' | 'fields' | 'preview'>('type');
  const [updateId, setUpdateId] = useState(() => `upd-${Date.now()}`);
  const [type, setType] = useState<UpdateType>('tracking');
  const [subject, setSubject] = useState('');
  const [note, setNote] = useState('');
  const [copyToAdmin, setCopyToAdmin] = useState(false);
  const [linkedStatus, setLinkedStatus] = useState<string>('');
  const [confirmPaymentChecked, setConfirmPaymentChecked] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<Array<{ filename: string; content_base64: string; sizeBytes: number }>>([]);

  const [preview, setPreview] = useState<PreviewPayload | null>(null);
  const [previewView, setPreviewView] = useState<'desktop' | 'mobile' | 'text'>('desktop');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [viewingHtml, setViewingHtml] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !order) return;
    setTab('compose');
    setStep('type');
    setUpdateId(`upd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    setSubject('');
    setNote('');
    setCopyToAdmin(false);
    setLinkedStatus('');
    setConfirmPaymentChecked(false);
    setAttachments([]);
    setPreview(null);
    setError(null);
    setSuccessMsg(null);
    setFields({
      payment_method: order.paymentMethod === 'BANK_TRANSFER' ? 'SEPA Bank Transfer (EUR)' : 'Cryptocurrency (BTC/ETH/USDT)',
      reference: order.orderNumber,
      carrier: order.trackingCarrier || 'DHL Express EU',
      tracking_number: order.trackingNumber || '',
      tracking_url: order.trackingUrl || '',
      estimated_delivery: order.estimatedDelivery || '2–4 business days',
    });

    void (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/communications`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { timeline?: TimelineEntry[] };
          setTimeline(data.timeline ?? []);
        }
      } catch {
        // Ignore timeline load errors
      }
    })();
  }, [open, order, getToken]);

  if (!order) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setError(`"${file.name}" exceeds the 5 MB per-file limit.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? '');
        const b64 = result.includes(',') ? result.split(',')[1] : result;
        setAttachments((prev) => [...prev.slice(0, 2), { filename: file.name, content_base64: b64, sizeBytes: file.size }]);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGeneratePreview = async () => {
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Admin session expired.');
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/updates/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          type,
          subtype: type,
          subject: subject.trim() || undefined,
          note,
          fields,
          copy_to_admin: copyToAdmin,
          linked_status: linkedStatus || null,
          attachments: attachments.map(({ filename, content_base64 }) => ({ filename, content_base64 })),
          order_snapshot: {
            orderNumber: order.orderNumber,
            email: order.email,
            customerName: order.customerName,
            totalAmount: order.totalAmount,
            currency: order.currency,
            status: order.status,
            statusLabel: order.statusLabel,
            paymentStatus: order.paymentStatus,
            shippingMethod: order.shippingMethod,
            shippingAddress: order.shippingAddress,
            shippingCity: order.shippingCity,
            shippingCountry: order.shippingCountry,
            items: order.items,
          },
        }),
      });
      const data = (await res.json()) as PreviewPayload & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not generate preview.');
        return;
      }
      setPreview(data);
      setSubject(data.subject);
      setStep('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSend = async (sendTestToAdmin = false) => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Admin session expired.');
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/updates/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          preview_id: preview.previewId,
          update_id: updateId,
          confirm_payment_checked: confirmPaymentChecked,
          send_test_to_admin: sendTestToAdmin,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || data.message || 'Could not send email.');
        return;
      }
      setSuccessMsg(data.message || 'Email sent.');
      if (!sendTestToAdmin) {
        onSent?.(data.message || `Update sent for ${order.orderNumber}.`);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Send failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} title={`Customer Updates — ${order.orderNumber}`} onClose={onClose} size="lg">
      <div className="mb-4 flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('compose')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'compose' ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
          }`}
        >
          <Mail className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
          Send update
        </button>
        <button
          type="button"
          onClick={() => setTab('timeline')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'timeline' ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
          }`}
        >
          Communications ({timeline.length})
        </button>
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      ) : null}
      {successMsg ? (
        <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {successMsg}
        </div>
      ) : null}

      {tab === 'timeline' ? (
        <div className="space-y-3">
          {timeline.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No emails recorded for this order yet in this server session.</p>
          ) : (
            timeline.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{item.subject}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-700 border border-slate-200">
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-slate-500">
                  {item.source === 'manual' ? `Sent by ${item.actor}` : 'Automatic'} · To {item.recipientMasked} ·{' '}
                  {new Date(item.createdAt).toLocaleString()}
                </p>
                {item.renderedHtml ? (
                  <button
                    type="button"
                    onClick={() => setViewingHtml(viewingHtml === item.renderedHtml ? null : item.renderedHtml)}
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {viewingHtml === item.renderedHtml ? 'Hide email' : 'View sent email'}
                  </button>
                ) : null}
                {viewingHtml === item.renderedHtml && item.renderedHtml ? (
                  <iframe
                    title="Sent email preview"
                    sandbox=""
                    srcDoc={item.renderedHtml}
                    className="mt-2 h-72 w-full rounded-lg border border-slate-200 bg-white"
                  />
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : step === 'type' ? (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Recipient locked to order customer: <strong>{order.customerName}</strong> ({order.email}) · Total:{' '}
            <strong className="font-mono">€{order.totalAmount}</strong>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {UPDATE_CARDS.map((card) => (
              <button
                key={card.type}
                type="button"
                onClick={() => {
                  setType(card.type);
                  setStep('fields');
                }}
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-brand hover:bg-blue-50/40"
              >
                <card.icon className="h-5 w-5 text-brand" aria-hidden="true" />
                <span className="mt-2 text-sm font-bold text-slate-900">{card.label}</span>
                <span className="mt-0.5 text-xs text-slate-500">{card.desc}</span>
              </button>
            ))}
          </div>
        </div>
      ) : step === 'fields' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-brand">
              {UPDATE_CARDS.find((c) => c.type === type)?.label}
            </span>
            <button type="button" onClick={() => setStep('type')} className="text-xs font-semibold text-slate-500 hover:text-brand">
              ← Change type
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Subject (leave blank for default)</label>
            <input
              type="text"
              maxLength={140}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={`Order #${order.orderNumber} update`}
              className="field text-sm"
            />
          </div>

          {type === 'payment' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Payment method (e.g. SEPA Bank Transfer)"
                value={fields.payment_method || ''}
                onChange={(e) => setFields({ ...fields, payment_method: e.target.value })}
                className="field text-xs"
              />
              <input
                type="text"
                placeholder="Bank name / Crypto network"
                value={fields.bank_name || ''}
                onChange={(e) => setFields({ ...fields, bank_name: e.target.value })}
                className="field text-xs"
              />
              <input
                type="text"
                placeholder="Account holder name"
                value={fields.account_name || ''}
                onChange={(e) => setFields({ ...fields, account_name: e.target.value })}
                className="field text-xs"
              />
              <input
                type="text"
                placeholder="IBAN / Account number / Wallet address"
                value={fields.account_number || ''}
                onChange={(e) => setFields({ ...fields, account_number: e.target.value })}
                className="field font-mono text-xs"
              />
              <input
                type="text"
                placeholder="Payment reference"
                value={fields.reference || order.orderNumber}
                onChange={(e) => setFields({ ...fields, reference: e.target.value })}
                className="field font-mono text-xs"
              />
              <input
                type="text"
                placeholder="Due date (optional)"
                value={fields.due_date || ''}
                onChange={(e) => setFields({ ...fields, due_date: e.target.value })}
                className="field text-xs"
              />
            </div>
          ) : type === 'tracking' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={fields.carrier || 'DHL Express EU'}
                onChange={(e) => setFields({ ...fields, carrier: e.target.value })}
                className="field text-xs"
              >
                {CARRIERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Tracking number"
                value={fields.tracking_number || ''}
                onChange={(e) => setFields({ ...fields, tracking_number: e.target.value })}
                className="field font-mono text-xs"
              />
              <input
                type="url"
                placeholder="https:// tracking URL (auto-built if blank)"
                value={fields.tracking_url || ''}
                onChange={(e) => setFields({ ...fields, tracking_url: e.target.value })}
                className="field text-xs"
              />
              <input
                type="text"
                placeholder="Estimated delivery (e.g. 2–4 business days)"
                value={fields.estimated_delivery || ''}
                onChange={(e) => setFields({ ...fields, estimated_delivery: e.target.value })}
                className="field text-xs"
              />
            </div>
          ) : type === 'request' ? (
            <div className="space-y-3">
              <input
                type="text"
                placeholder="What needs confirmation? (e.g. Delivery address / Phone number)"
                value={fields.request_topic || ''}
                onChange={(e) => setFields({ ...fields, request_topic: e.target.value })}
                className="field text-xs"
              />
              <textarea
                rows={3}
                placeholder="Question or confirmation instructions for the customer…"
                value={fields.question || ''}
                onChange={(e) => setFields({ ...fields, question: e.target.value })}
                className="field text-xs"
              />
              <input
                type="text"
                placeholder="Response deadline (optional, e.g. within 48 hours)"
                value={fields.deadline || ''}
                onChange={(e) => setFields({ ...fields, deadline: e.target.value })}
                className="field text-xs"
              />
            </div>
          ) : (
            <textarea
              rows={4}
              placeholder="Write your custom message (use **bold** for emphasis)…"
              value={fields.body || ''}
              onChange={(e) => setFields({ ...fields, body: e.target.value })}
              className="field text-xs"
            />
          )}

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label className="font-semibold text-slate-700">Personal note (optional)</label>
              <span className="text-slate-400">{note.length}/1000</span>
            </div>
            <textarea
              rows={2}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional personal note added above the order summary…"
              className="field text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
              <Paperclip className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Attach PDF/PNG/JPG
              <input type="file" accept=".pdf,.png,.jpg,.jpeg" multiple onChange={handleFileChange} className="hidden" />
            </label>
            {attachments.length > 0 ? (
              <span className="text-slate-600">{attachments.map((a) => a.filename).join(', ')}</span>
            ) : null}
          </div>

          <div className="space-y-2 text-xs">
            {type === 'tracking' ? (
              <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={linkedStatus === 'SHIPPED'}
                  onChange={(e) => setLinkedStatus(e.target.checked ? 'SHIPPED' : '')}
                  className="h-4 w-4 rounded border-slate-300 text-brand"
                />
                <span>Also mark order as <strong>Shipped</strong> (sends only this email — no duplicate status email)</span>
              </label>
            ) : type === 'payment' ? (
              <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={linkedStatus === 'PAID'}
                  onChange={(e) => setLinkedStatus(e.target.checked ? 'PAID' : '')}
                  className="h-4 w-4 rounded border-slate-300 text-brand"
                />
                <span>Also mark order as <strong>Paid</strong> (only if payment is verified; suppresses duplicate email)</span>
              </label>
            ) : null}

            <label className="flex cursor-pointer items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={copyToAdmin}
                onChange={(e) => setCopyToAdmin(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand"
              />
              <span>Send me a separate copy (subject prefixed [Copy], never visible to customer)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" isLoading={busy} disabled={busy} onClick={handleGeneratePreview}>
              Preview branded email →
            </Button>
          </div>
        </div>
      ) : preview ? (
        <div className="space-y-4">
          {preview.warnings.length > 0 ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> Please review before sending:
              </p>
              <ul className="mt-1 list-disc pl-5 space-y-0.5">
                {preview.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-slate-700">
              <strong>To:</strong> {preview.customerName} &lt;{preview.recipient}&gt; · <strong>Subject:</strong> {preview.subject}
            </p>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              {(['desktop', 'mobile', 'text'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreviewView(mode)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize ${
                    previewView === mode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {previewView === 'text' ? (
            <pre className="max-h-80 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs whitespace-pre-wrap text-slate-800">
              {preview.text}
            </pre>
          ) : (
            <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100 p-2">
              <iframe
                title="Branded email preview"
                sandbox=""
                srcDoc={preview.html}
                className={`h-80 rounded-lg bg-white transition-all ${previewView === 'mobile' ? 'w-[340px]' : 'w-full'}`}
              />
            </div>
          )}

          {type === 'payment' ? (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-xs font-medium text-blue-950">
              <input
                type="checkbox"
                checked={confirmPaymentChecked}
                onChange={(e) => setConfirmPaymentChecked(e.target.checked)}
                className="h-4 w-4 rounded border-blue-300 text-brand"
              />
              <span>I have checked that the payment account details and reference are correct.</span>
            </label>
          ) : null}

          <p className="text-xs font-semibold text-slate-800">
            Confirm: Send this {type} email to {preview.customerName} &lt;{preview.recipient}&gt; for order #{order.orderNumber}?
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setStep('fields')}>
                ← Edit
              </Button>
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => void handleSend(true)}>
                Send test to me
              </Button>
            </div>
            <Button
              variant="primary"
              isLoading={busy}
              disabled={busy || (type === 'payment' && !confirmPaymentChecked)}
              onClick={() => void handleSend(false)}
              className="gap-1.5"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Confirm &amp; send email
            </Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}

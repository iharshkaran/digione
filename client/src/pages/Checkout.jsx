import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CircleAlert, FlaskConical, Lock, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { useCart } from '../lib/cart.jsx';
import { money } from '../lib/format.js';
import { ProductImage } from '../components/FacetCover.jsx';
import { ErrorState, PageLoader, Spinner } from '../components/ui.jsx';
import { useState } from 'react';

/** Razorpay's hosted checkout receives payment details; Digione stores only verified payment references. */
function RazorpayPanel({ order, config }) {
  const navigate = useNavigate();
  const cart = useCart();
  const qc = useQueryClient();
  const [paymentError, setPaymentError] = useState('');

  const start = useMutation({
    mutationFn: () => api.post(`/checkout/${order.id}/pay`, {}),
    onSuccess: async (paymentOrder) => {
      setPaymentError('');
      if (paymentOrder.status === 'paid') {
        navigate(`/orders/${order.id}?new=1`, { replace: true });
        return;
      }
      const open = () => {
        if (!window.Razorpay) { setPaymentError('Razorpay Checkout could not load. Check your connection and try again.'); return; }
        const checkout = new window.Razorpay({
          key: paymentOrder.keyId,
          amount: paymentOrder.amount,
          currency: paymentOrder.currency,
          name: paymentOrder.name,
          description: paymentOrder.description,
          order_id: paymentOrder.razorpayOrderId,
          prefill: paymentOrder.prefill,
          theme: { color: '#6947ff' },
          handler: async (result) => {
            try {
              await api.post(`/checkout/${order.id}/verify`, result);
              order.items.forEach((item) => cart.remove(item.productId));
              qc.invalidateQueries({ queryKey: ['library'] });
              qc.invalidateQueries({ queryKey: ['orders'] });
              navigate(`/orders/${order.id}?new=1`, { replace: true });
            } catch (error) { setPaymentError(error.message || 'Payment confirmation is still pending. Refresh your Library in a moment.'); }
          },
          modal: { ondismiss: () => setPaymentError('Payment window closed. You have not been charged unless Razorpay confirms it.') },
        });
        checkout.open();
      };
      if (window.Razorpay) { open(); return; }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = open;
      script.onerror = () => setPaymentError('Razorpay Checkout could not load. Check your connection and try again.');
      document.body.appendChild(script);
    },
  });

  return (
    <div className="card flex flex-col p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[13px] text-muted">Secure payment by</p>
          <p className="mt-0.5 font-display text-[32px] font-bold leading-none tracking-[-0.04em] text-iris">Razorpay</p>
        </div>
        {config.testMode && <span className="rounded-full bg-warn-soft px-3 py-1.5 text-xs font-semibold text-warn">Test mode</span>}
      </div>

      <ul className="mt-6 grid gap-2.5 text-sm text-ink-soft sm:grid-cols-2">
        <li className="tile flex items-center gap-3 p-4"><Lock className="size-4 shrink-0 text-iris" /> Payment details are handled by Razorpay Checkout.</li>
        <li className="tile flex items-center gap-3 p-4"><ShieldCheck className="size-4 shrink-0 text-iris" /> Downloads unlock after the server verifies Razorpay’s signature.</li>
      </ul>

      {(start.isError || paymentError) && <p className="mt-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">{paymentError || start.error.message}</p>}

      <button className="btn-primary btn-lg mt-6 w-full" disabled={start.isPending} onClick={() => start.mutate()}>
        {start.isPending ? <Spinner className="size-4 text-white" /> : <Lock className="size-4" />}
        {start.isPending ? 'Starting secure checkout…' : `Pay ${money(order.totalCents)} with Razorpay`}
      </button>
      <p className="mt-3 text-center text-xs text-muted">Card, UPI and bank details are handled by Razorpay Checkout.</p>
    </div>
  );
}

/** The fallback is a clearly labelled simulated payment; no card details are collected. */
function DemoCardForm({ order }) {
  const navigate = useNavigate();
  const cart = useCart();
  const qc = useQueryClient();
  const pay = useMutation({
    mutationFn: () => api.post(`/checkout/${order.id}/demo-pay`, {}),
    onSuccess: () => {
      order.items.forEach((item) => cart.remove(item.productId));
      qc.invalidateQueries({ queryKey: ['library'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      navigate(`/orders/${order.id}?new=1`, { replace: true });
    },
  });
  return <section className="card p-6 sm:p-8">
    <div className="flex items-start gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-lilac text-iris"><FlaskConical className="size-5"/></span><div><h2 className="text-lg font-semibold">Demo payment</h2><p className="mt-1 text-sm leading-6 text-ink-soft">This local checkout simulates a successful payment. No card details are requested, sent, or charged.</p></div></div>
    {pay.isError && <p className="mt-5 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">{pay.error.message}</p>}
    <button className="btn-primary btn-lg mt-6 w-full" disabled={pay.isPending} onClick={() => pay.mutate()}>{pay.isPending ? <Spinner className="size-4 text-white"/> : <Check className="size-4"/>}{pay.isPending ? 'Completing…' : `Complete demo payment · ${money(order.totalCents)}`}</button>
  </section>;
}

export default function Checkout() {
  const { orderId } = useParams();
  const order = useQuery({ queryKey: ['order', orderId], queryFn: () => api.get(`/orders/${orderId}`) });
  const payments = useQuery({ queryKey: ['payments-config'], queryFn: () => api.get('/payments/config'), staleTime: Infinity });

  if (order.isPending || payments.isPending) return <PageLoader />;
  if (order.isError) return <div className="container-page pt-16"><ErrorState error={order.error} /></div>;
  if (order.data.status === 'paid') return <Navigate to={`/orders/${orderId}`} replace />;

  const o = order.data;
  const useRazorpay = payments.data?.provider === 'razorpay';

  return (
    <div className="container-page max-w-6xl pt-4">
      <Link to="/cart" className="text-sm text-muted hover:text-ink">← Back to cart</Link>
      <h1 className="mt-3 text-[40px] leading-[1.05] tracking-[-0.04em] sm:text-[52px]">Payment</h1>

      {!useRazorpay && (
        <div className="mt-6 flex items-start gap-3 rounded-[var(--radius-inner)] bg-warn-soft p-4 text-sm text-ink-soft">
          <FlaskConical className="mt-0.5 size-5 shrink-0 text-warn" />
          <div>
            <p className="font-semibold text-ink">Demo checkout — no real payment is taken.</p>
            <p className="mt-0.5">
              The server creates and prices the order. Downloads unlock after you complete the simulated payment below.
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_400px]">
        {useRazorpay ? <RazorpayPanel order={o} config={payments.data} /> : <DemoCardForm order={o} />}

        <aside className="card-dark h-fit p-6 sm:p-7">
          <p className="text-[13px] text-white/45">Order</p>
          <p className="font-mono text-sm text-white/80">{o.receiptNumber}</p>
          <ul className="mt-5 space-y-2.5">
            {o.items.map((i) => (
              <li key={i.productId} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-2.5 pr-4">
                <ProductImage product={{ ...i, id: i.productId }} className="h-12 w-16 shrink-0 rounded-xl" showIcon={false} />
                <span className="line-clamp-2 flex-1 text-sm text-white/85">{i.title}</span>
                <span className="font-display text-sm font-semibold text-white">{i.priceCents ? money(i.priceCents) : 'Free'}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between text-white/55"><dt>Subtotal</dt><dd>{money(o.subtotalCents)}</dd></div>
            {o.discountCents > 0 && <div className="flex justify-between text-[#7ef0bd]"><dt>Discounts</dt><dd>−{money(o.discountCents)}</dd></div>}
          </dl>
          <div className="mt-4 flex items-end justify-between border-t border-white/10 pt-4">
            <span className="text-sm text-white/55">Total</span>
            <span className="numeral text-[40px] leading-none text-white">{money(o.totalCents)}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

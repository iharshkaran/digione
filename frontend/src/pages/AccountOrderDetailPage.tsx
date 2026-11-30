import { ArrowLeft, CheckCircle2, Clock3, PackageCheck, XCircle } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import type { RootState } from "@/redux/store";
import { useOrders } from "@/hooks/useOrders";
import { usePublicProducts } from "@/hooks/usePublicData";
import ProductResourceAccess from "@/components/product/ProductResourceAccess";
import type { Order } from "@/redux/orderSlice";

const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(amount);

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en", { dateStyle: "long", timeStyle: "short" }).format(date);
};

function StatusIcon({ status }: { status: Order["paymentStatus"] }) {
  if (status === "success") return <CheckCircle2 className="h-5 w-5 text-emerald-600" />;
  if (status === "failed") return <XCircle className="h-5 w-5 text-red-600" />;
  return <Clock3 className="h-5 w-5 text-amber-600" />;
}

export default function AccountOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { loading, error, refetch } = useOrders("buyer");
  usePublicProducts();
  const orders = useSelector((state: RootState) => state.orders.orders);
  const products = useSelector((state: RootState) => state.publicProducts.products);
  const order = orders.find((item) => item._id === orderId);
  const product = order ? products.find((item) => item._id === order.productId) : undefined;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/account/orders" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> All orders</Link>

        {loading ? (
          <div className="mt-7 h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" aria-label="Loading order details" />
        ) : error ? (
          <div className="mt-7 rounded-2xl border border-red-200 bg-white p-8 text-center">
            <h1 className="text-xl font-semibold">Could not load order details</h1>
            <p className="mt-2 text-sm text-slate-500">{error}</p>
            <Button onClick={() => void refetch()} className="mt-4 bg-indigo-600 hover:bg-indigo-700">Try again</Button>
          </div>
        ) : !order ? (
          <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-xl font-semibold">Order not found</h1>
            <p className="mt-2 text-sm text-slate-500">This order may not belong to your account or it may no longer be available.</p>
            <Link to="/account/orders" className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white hover:bg-indigo-700">Back to orders</Link>
          </div>
        ) : (
          <>
            <div className="mt-5">
              <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Order details</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">{order.productTitle}</h1>
              <p className="mt-2 break-all text-sm text-slate-500">Reference: {order._id}</p>
            </div>

            <article className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-3 border-b border-slate-100 p-5 sm:p-6">
                <StatusIcon status={order.paymentStatus} />
                <div>
                  <p className="font-semibold capitalize">Payment {order.paymentStatus}</p>
                  <p className="mt-0.5 text-sm text-slate-500">Placed {formatDate(order.createdAt)}</p>
                </div>
              </div>

              <dl className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Product</dt><dd className="mt-1 font-medium">{order.productTitle}</dd></div>
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total paid</dt><dd className="mt-1 text-lg font-bold">{formatPrice(order.productPrice)}</dd></div>
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order reference</dt><dd className="mt-1 break-all text-sm font-medium">{order._id}</dd></div>
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order date</dt><dd className="mt-1 text-sm font-medium">{formatDate(order.createdAt)}</dd></div>
              </dl>

              <div className="border-t border-slate-100 p-5 sm:p-6">
                {order.paymentStatus === "success" ? (
                  <>
                    <h2 className="flex items-center gap-2 font-semibold"><PackageCheck className="h-5 w-5 text-indigo-600" /> Digital access</h2>
                    {order.links?.length ? (
                      <div className="mt-3 space-y-2">
                        {order.links.map((item, index) => <div key={`${item.url}-${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm font-medium text-indigo-700 hover:border-indigo-200 hover:bg-indigo-50"><span className="truncate">{item.title || `Access file ${index + 1}`}</span><ProductResourceAccess link={item} compact /></div>)}
                      </div>
                    ) : <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">Access details were sent to your purchase email. Contact support with this order reference if you need help.</p>}
                  </>
                ) : <p className="text-sm leading-6 text-slate-600">Digital access will be available here after payment is confirmed. If a payment was debited but this status has not updated, contact support with your order reference.</p>}
              </div>

              <div className="flex flex-col gap-2 border-t border-slate-100 p-5 sm:flex-row sm:justify-between sm:p-6">
                {product ? <Link to={`/products/${product.slug}`} className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50">View product</Link> : <span />}
                <Link to="/help" className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50">Get help</Link>
              </div>
            </article>
          </>
        )}
      </section>
    </main>
  );
}

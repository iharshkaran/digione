import { useMemo } from "react";
import { ArrowLeft, ExternalLink, PackageOpen, RefreshCw, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import type { RootState } from "@/redux/store";
import { useOrders } from "@/hooks/useOrders";
import { usePublicProducts } from "@/hooks/usePublicData";
import type { Order } from "@/redux/orderSlice";

const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(amount);

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function statusStyle(status: Order["paymentStatus"]) {
  if (status === "success") return "bg-emerald-50 text-emerald-700";
  if (status === "failed") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-700";
}

export default function AccountOrdersPage() {
  const { loading, error, refetch } = useOrders("buyer");
  usePublicProducts();
  const orders = useSelector((state: RootState) => state.orders.orders);
  const products = useSelector((state: RootState) => state.publicProducts.products);
  const orderedOrders = useMemo(
    () => [...orders].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")),
    [orders],
  );

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/account" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> Account overview</Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Purchases</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Your orders</h1>
            <p className="mt-2 text-sm text-slate-500">Orders placed with this account email.</p>
          </div>
          <Button variant="outline" onClick={() => void refetch()} disabled={loading} className="gap-2"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
        </div>

        {loading ? (
          <div className="mt-7 space-y-3" aria-label="Loading orders">
            {[1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : error ? (
          <div className="mt-7 rounded-2xl border border-red-200 bg-white p-8 text-center">
            <h2 className="font-semibold">Could not load your orders</h2>
            <p className="mt-2 text-sm text-slate-500">{error}</p>
            <Button onClick={() => void refetch()} className="mt-4 bg-indigo-600 hover:bg-indigo-700">Try again</Button>
          </div>
        ) : orderedOrders.length === 0 ? (
          <div className="mt-7 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <PackageOpen className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-lg font-semibold">No orders yet</h2>
            <p className="mt-2 text-sm text-slate-500">Once you complete a purchase using this account email, it will appear here.</p>
            <Link to="/products" className="mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700"><ShoppingBag className="h-4 w-4" /> Explore products</Link>
          </div>
        ) : (
          <div className="mt-7 space-y-4">
            {orderedOrders.map((order) => {
              const product = products.find((item) => item._id === order.productId);
              return (
                <article key={order._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold">{order.productTitle}</h2>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle(order.paymentStatus)}`}>{order.paymentStatus}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-500">Ordered {formatDate(order.createdAt)}</p>
                      <p className="mt-1 break-all text-xs text-slate-400">Order reference: {order._id}</p>
                    </div>
                    <p className="shrink-0 text-lg font-bold">{formatPrice(order.productPrice)}</p>
                  </div>

                  <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    {order.paymentStatus === "success" ? (
                      order.links?.length ? (
                        <div className="flex flex-wrap gap-2">
                          {order.links.map((item, index) => <a key={`${item.url}-${index}`} href={item.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100">{item.title || `Access file ${index + 1}`} <ExternalLink className="h-4 w-4" /></a>)}
                        </div>
                      ) : <p className="text-sm text-slate-500">Access details were sent to your purchase email.</p>
                    ) : <p className="text-sm text-slate-500">Digital access is available after payment is confirmed.</p>}
                    <div className="flex items-center gap-4">
                      {product && <Link to={`/products/${product.slug}`} className="text-sm font-semibold text-slate-600 hover:underline">View product</Link>}
                      <Link to={`/account/orders/${order._id}`} className="text-sm font-semibold text-indigo-600 hover:underline">Order details</Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

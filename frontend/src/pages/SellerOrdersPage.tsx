import { useMemo, useState } from "react";
import { ArrowLeft, CircleDollarSign, Clock3, Search, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrders } from "@/hooks/useOrders";
import type { Order } from "@/redux/orderSlice";
import type { RootState } from "@/redux/store";

type OrderFilter = "all" | "success" | "pending" | "failed";

const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(amount);

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
};

function statusStyle(status: Order["paymentStatus"]) {
  if (status === "success") return "bg-emerald-50 text-emerald-700";
  if (status === "failed") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-700";
}

export default function SellerOrdersPage() {
  const { loading, error, refetch } = useOrders("partner");
  const orders = useSelector((state: RootState) => state.orders.orders);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [query, setQuery] = useState("");

  const paidOrders = orders.filter((order) => order.paymentStatus === "success");
  const paidRevenue = paidOrders.reduce((total, order) => total + (order.partnerAmount ?? 0), 0);
  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = filter === "all" || order.paymentStatus === filter;
      const matchesQuery = !normalizedQuery || `${order.productTitle} ${order.customerName ?? ""} ${order._id}`.toLowerCase().includes(normalizedQuery);
      return matchesStatus && matchesQuery;
    });
  }, [orders, filter, query]);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/seller" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> Seller dashboard</Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Sales management</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Orders</h1><p className="mt-2 text-sm text-slate-500">Order activity for your products.</p></div>
          <Button variant="outline" onClick={() => void refetch()} disabled={loading} className="gap-2"><Clock3 className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Paid orders</p><p className="mt-2 text-2xl font-bold">{paidOrders.length}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><CircleDollarSign className="h-4 w-4" /> Your earnings from paid orders</p><p className="mt-2 text-2xl font-bold">{formatPrice(paidRevenue)}</p></div>
        </div>

        {error ? (
          <div className="mt-7 rounded-2xl border border-red-200 bg-white p-8 text-center"><h2 className="font-semibold">Could not load seller orders</h2><p className="mt-2 text-sm text-slate-500">{error}</p><Button onClick={() => void refetch()} className="mt-4 bg-indigo-600 hover:bg-indigo-700">Try again</Button></div>
        ) : (
          <>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {(["all", "success", "pending", "failed"] as OrderFilter[]).map((value) => (
                  <button key={value} type="button" onClick={() => setFilter(value)} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium capitalize transition ${filter === value ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"}`}>{value === "success" ? "Paid" : value === "all" ? "All orders" : value}</button>
                ))}
              </div>
              <div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders…" className="pl-9" aria-label="Search orders" /></div>
            </div>

            {loading ? (
              <div className="mt-4 space-y-3" aria-label="Loading seller orders">{[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}</div>
            ) : filteredOrders.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><ShoppingBag className="mx-auto h-10 w-10 text-slate-300" /><h2 className="mt-4 font-semibold">{orders.length ? "No matching orders" : "No orders yet"}</h2><p className="mt-2 text-sm text-slate-500">{orders.length ? "Try changing the status filter or search." : "Orders for your products will appear here after checkout."}</p><Link to="/seller/products" className="mt-5 inline-flex text-sm font-semibold text-indigo-600 hover:underline">Manage products</Link></div>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredOrders.map((order) => (
                  <article key={order._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h2 className="truncate font-semibold">{order.productTitle}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle(order.paymentStatus)}`}>{order.paymentStatus === "success" ? "Paid" : order.paymentStatus}</span></div>
                      <p className="mt-2 text-sm text-slate-500">{order.customerName ? `Customer: ${order.customerName} · ` : ""}{formatDate(order.createdAt)}</p>
                      <p className="mt-1 break-all text-xs text-slate-400">Order {order._id}</p>
                    </div>
                    <div className="mt-4 flex shrink-0 items-end justify-between gap-6 sm:mt-0 sm:text-right"><div><p className="text-xs text-slate-500">Product price</p><p className="mt-1 font-medium">{formatPrice(order.productPrice)}</p></div><div><p className="text-xs text-slate-500">Your earning</p><p className="mt-1 font-semibold">{order.paymentStatus === "success" ? formatPrice(order.partnerAmount ?? 0) : "—"}</p></div></div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

import { useMemo } from "react";
import { ArrowLeft, BarChart3, CircleDollarSign, Clock3, ShoppingBag, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import AIAnalytics from "@/components/partner/AIAnalytics";
import { useOrders } from "@/hooks/useOrders";
import { usePublicProducts } from "@/hooks/usePublicData";
import type { RootState } from "@/redux/store";
import type { Order } from "@/redux/orderSlice";

const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);

function monthKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}`;
}

function makeMonthlyTrend(orders: Order[]) {
  const now = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const key = monthKey(date);
    const monthOrders = orders.filter((order) => {
      if (order.paymentStatus !== "success") return false;
      const createdAt = new Date(order.createdAt);
      return !Number.isNaN(createdAt.getTime()) && monthKey(createdAt) === key;
    });
    return {
      month: new Intl.DateTimeFormat("en", { month: "short" }).format(date),
      sales: monthOrders.length,
      earnings: monthOrders.reduce((sum, order) => sum + (order.partnerAmount ?? 0), 0),
    };
  });
}

export default function SellerAnalyticsPage() {
  const { loading, error, refetch } = useOrders("partner");
  usePublicProducts();
  const orders = useSelector((state: RootState) => state.orders.orders);
  const partner = useSelector((state: RootState) => state.partner.partner);
  const products = useSelector((state: RootState) => state.publicProducts.products);

  const paidOrders = useMemo(() => orders.filter((order) => order.paymentStatus === "success"), [orders]);
  const pendingOrders = orders.filter((order) => order.paymentStatus === "pending");
  const grossRevenue = paidOrders.reduce((sum, order) => sum + order.productPrice, 0);
  const sellerEarnings = paidOrders.reduce((sum, order) => sum + (order.partnerAmount ?? 0), 0);
  const monthlyTrend = useMemo(() => makeMonthlyTrend(orders), [orders]);
  const productPerformance = useMemo(() => {
    const performance = new Map<string, { title: string; sales: number; earnings: number }>();
    paidOrders.forEach((order) => {
      const current = performance.get(order.productId) ?? { title: order.productTitle, sales: 0, earnings: 0 };
      current.sales += 1;
      current.earnings += order.partnerAmount ?? 0;
      performance.set(order.productId, current);
    });
    return [...performance.values()].sort((a, b) => b.sales - a.sales).slice(0, 6);
  }, [paidOrders]);
  const maxProductSales = Math.max(1, ...productPerformance.map((item) => item.sales));
  const sellerProducts = products.filter((product) => product.partnerId === partner?._id);

  const analyticsData = {
    partner: { id: partner?._id ?? "", name: partner?.name ?? "Creator" },
    summary: { totalRevenue: sellerEarnings, totalSales: paidOrders.length, totalProducts: sellerProducts.length },
    products: sellerProducts.filter((product) => product._id).map((product) => ({
      id: product._id!, title: product.title, type: product.type, price: product.price,
      totalSales: product.totalSales ?? 0, totalRevenue: product.totalRevenue ?? 0,
    })),
    orders: paidOrders.map((order) => ({ productTitle: order.productTitle, partnerAmount: order.partnerAmount ?? 0, createdAt: order.createdAt })),
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link to="/seller" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> Seller dashboard</Link>
            <p className="mt-5 text-sm font-semibold uppercase tracking-wider text-indigo-600">Performance</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Sales analytics</h1>
            <p className="mt-2 text-sm text-slate-500">A view of paid orders and earnings from your products.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/seller/orders" className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium transition hover:bg-slate-50">View orders</Link>
            <Button variant="outline" onClick={() => void refetch()} disabled={loading} className="gap-2"><TrendingUp className={`h-4 w-4 ${loading ? "animate-pulse" : ""}`} /> Refresh</Button>
          </div>
        </div>

        {error && <div className="rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700">Could not load analytics: {error}</div>}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><ShoppingBag className="h-4 w-4" /> Paid orders</p><p className="mt-3 text-2xl font-bold">{loading ? "—" : paidOrders.length}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><CircleDollarSign className="h-4 w-4" /> Gross sales</p><p className="mt-3 text-2xl font-bold">{loading ? "—" : formatPrice(grossRevenue)}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><BarChart3 className="h-4 w-4" /> Your earnings</p><p className="mt-3 text-2xl font-bold">{loading ? "—" : formatPrice(sellerEarnings)}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="flex items-center gap-2 text-sm text-slate-500"><Clock3 className="h-4 w-4" /> Pending orders</p><p className="mt-3 text-2xl font-bold">{loading ? "—" : pendingOrders.length}</p></div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">Monthly earnings</h2><p className="mt-1 text-sm text-slate-500">Seller share from paid orders · last 6 months</p></div><span className="text-xs text-slate-400">INR</span></div>
            <div className="mt-5 h-72 w-full">
              {loading ? <div className="h-full animate-pulse rounded-xl bg-slate-100" /> : <ResponsiveContainer width="100%" height="100%"><BarChart data={monthlyTrend} margin={{ top: 10, right: 8, left: 4, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} /><YAxis axisLine={false} tickLine={false} width={54} tickFormatter={(value) => `₹${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`} /><Tooltip formatter={(value) => formatPrice(Number(value))} /><Bar dataKey="earnings" name="Your earnings" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={46} /></BarChart></ResponsiveContainer>}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="font-semibold">Top products</h2>
            <p className="mt-1 text-sm text-slate-500">Ranked by completed sales</p>
            {loading ? <div className="mt-5 h-56 animate-pulse rounded-xl bg-slate-100" /> : productPerformance.length === 0 ? <div className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Paid product sales will appear here.</div> : (
              <div className="mt-5 space-y-5">{productPerformance.map((item) => <div key={item.title}><div className="flex items-start justify-between gap-3 text-sm"><span className="line-clamp-1 font-medium">{item.title}</span><span className="shrink-0 text-slate-500">{item.sales} {item.sales === 1 ? "sale" : "sales"}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.max(6, (item.sales / maxProductSales) * 100)}%` }} /></div><p className="mt-1 text-xs text-slate-500">{formatPrice(item.earnings)} earnings</p></div>)}</div>
            )}
          </section>
        </div>

        <AIAnalytics analyticsData={analyticsData} />
      </section>
    </main>
  );
}

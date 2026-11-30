import { useMemo } from "react";
import { ArrowLeft, BookOpen, PackageOpen, RefreshCw, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { CategoryThumbnail, PRODUCT_TYPE_META } from "@/components/product/Productmeta";
import ProductResourceAccess from "@/components/product/ProductResourceAccess";
import { useOrders } from "@/hooks/useOrders";
import { usePublicPartners, usePublicProducts } from "@/hooks/usePublicData";
import type { RootState } from "@/redux/store";

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}

export default function AccountLibraryPage() {
  const { loading, error, refetch } = useOrders("buyer");
  usePublicProducts();
  usePublicPartners();
  const orders = useSelector((state: RootState) => state.orders.orders);
  const products = useSelector((state: RootState) => state.publicProducts.products);
  const creators = useSelector((state: RootState) => state.publicPartners.partners);

  const libraryItems = useMemo(() => {
    const latestPaidOrderByProduct = new Map<string, (typeof orders)[number]>();
    [...orders]
      .filter((order) => order.paymentStatus === "success")
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
      .forEach((order) => {
        if (!latestPaidOrderByProduct.has(order.productId)) latestPaidOrderByProduct.set(order.productId, order);
      });
    return [...latestPaidOrderByProduct.values()];
  }, [orders]);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/account" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> Account overview</Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Purchased products</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Your library</h1>
            <p className="mt-2 text-sm text-slate-500">Access files for purchases with confirmed payment.</p>
          </div>
          <Button variant="outline" onClick={() => void refetch()} disabled={loading} className="gap-2"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
        </div>

        {loading ? (
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading library">
            {[1, 2, 3].map((item) => <div key={item} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : error ? (
          <div className="mt-7 rounded-2xl border border-red-200 bg-white p-8 text-center">
            <h2 className="font-semibold">Could not load your library</h2>
            <p className="mt-2 text-sm text-slate-500">{error}</p>
            <Button onClick={() => void refetch()} className="mt-4 bg-indigo-600 hover:bg-indigo-700">Try again</Button>
          </div>
        ) : libraryItems.length === 0 ? (
          <div className="mt-7 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <PackageOpen className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-lg font-semibold">Your library is empty</h2>
            <p className="mt-2 text-sm text-slate-500">Completed digital product purchases will appear here.</p>
            <Link to="/products" className="mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700"><ShoppingBag className="h-4 w-4" /> Explore products</Link>
          </div>
        ) : (
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {libraryItems.map((order) => {
              const product = products.find((item) => item._id === order.productId);
              const creator = product ? creators.find((item) => item._id === product.partnerId) : undefined;
              return (
                <article key={order.productId} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="relative h-44 bg-slate-100">
                    {product?.thumbnailUrl
                      ? <img src={product.thumbnailUrl} alt={product.title} className="h-full w-full object-cover" />
                      : <CategoryThumbnail type={product?.type ?? "other"} fill />}
                    {product && <span className="absolute bottom-3 left-3 rounded-md bg-white/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700">{PRODUCT_TYPE_META[product.type]?.label ?? "Digital product"}</span>}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-lg font-semibold">{order.productTitle}</h2>
                    {creator && <p className="mt-1 text-sm text-slate-500">by {creator.name}</p>}
                    <p className="mt-2 text-xs text-slate-400">Purchased {formatDate(order.createdAt)}</p>

                    <div className="mt-5 flex-1 border-t border-slate-100 pt-4">
                      <h3 className="flex items-center gap-2 text-sm font-semibold"><BookOpen className="h-4 w-4 text-indigo-600" /> Product access</h3>
                      {order.links?.length ? (
                        <div className="mt-3 space-y-2">
                          {order.links.map((item, index) => <div key={`${item.url}-${index}`} className="flex items-center justify-between gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2.5 text-sm font-medium text-indigo-700"><span className="truncate">{item.title || `Access file ${index + 1}`}</span><ProductResourceAccess link={item} compact /></div>)}
                        </div>
                      ) : <p className="mt-2 text-sm leading-5 text-slate-500">Access details were sent to your purchase email. Contact support if you need help.</p>}
                    </div>

                    <Link to={`/account/orders/${order._id}`} className="mt-4 text-sm font-semibold text-indigo-600 hover:underline">View order details</Link>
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

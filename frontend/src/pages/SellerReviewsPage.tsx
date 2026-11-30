import { ArrowLeft, MessageSquareText, Package, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { usePublicProducts } from "@/hooks/usePublicData";
import type { RootState } from "@/redux/store";

export default function SellerReviewsPage() {
  usePublicProducts();
  const partner = useSelector((state: RootState) => state.partner.partner);
  const products = useSelector((state: RootState) => state.publicProducts.products);
  const publishedProducts = products.filter((product) => product.partnerId === partner?._id && product.status === "published");

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/seller" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> Seller dashboard</Link>
        <div className="mt-5">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Customer feedback</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Product reviews</h1>
          <p className="mt-2 text-sm text-slate-500">Review ratings and customer feedback for your products.</p>
        </div>

        <div className="mt-7 rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><MessageSquareText className="h-6 w-6" /></span>
            <div>
              <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">Reviews not enabled yet</span>
              <h2 className="mt-3 text-xl font-semibold">Customer reviews aren’t available on SelloraAI yet</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">This workspace doesn’t have review collection or seller reply support connected yet. No ratings or customer comments are being shown here until those features are available.</p>
            </div>
          </div>

          <div className="mt-7 border-t border-slate-100 pt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h3 className="font-semibold">Your published products</h3><p className="mt-1 text-sm text-slate-500">{publishedProducts.length} {publishedProducts.length === 1 ? "product" : "products"} currently visible in the marketplace.</p></div>
              <Link to="/seller/products" className="text-sm font-semibold text-indigo-600 hover:underline">Manage products</Link>
            </div>

            {publishedProducts.length ? (
              <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
                {publishedProducts.map((product) => (
                  <div key={product._id ?? product.slug} className="flex items-center justify-between gap-4 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Package className="h-5 w-5" /></span>
                      <div className="min-w-0"><p className="truncate text-sm font-medium">{product.title}</p><p className="mt-0.5 text-xs text-slate-500">{product.totalSales ?? 0} sales</p></div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500"><Star className="h-3.5 w-3.5" /> No reviews</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center">
                <p className="text-sm text-slate-500">You don’t have any published products to show here yet.</p>
                <Link to="/seller/products" className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline">Publish a product</Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

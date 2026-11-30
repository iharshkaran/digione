import { ArrowLeft, ArrowRight, PackageOpen, Trash2 } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CategoryThumbnail, PRODUCT_TYPE_META } from "@/components/product/Productmeta";
import { clearCart, removeCartItem } from "@/redux/cartSlice";
import type { AppDispatch, RootState } from "@/redux/store";

const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);

export default function CartPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const items = useSelector((state: RootState) => state.cart.items);
  const subtotal = items.reduce((sum, item) => sum + Number(item.product.price || 0), 0);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/products" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Continue shopping
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Your selection</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Shopping cart</h1>
          </div>
          {items.length > 0 && (
            <Button variant="outline" onClick={() => dispatch(clearCart())} className="gap-2 text-slate-600">
              <Trash2 className="h-4 w-4" /> Clear cart
            </Button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <PackageOpen className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-lg font-semibold">Your cart is empty</h2>
            <p className="mt-2 text-sm text-slate-500">Explore the marketplace and save products you want to buy.</p>
            <Button onClick={() => navigate("/products")} className="mt-5 gap-2 bg-indigo-600 hover:bg-indigo-700">
              Explore products <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="space-y-3" aria-label="Cart items">
              {items.map(({ product, creatorName }) => (
                <article key={product.slug} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
                  <Link to={`/products/${product.slug}`} className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-40" aria-label={`View ${product.title}`}>
                    {product.thumbnailUrl
                      ? <img src={product.thumbnailUrl} alt={product.title} className="h-full w-full object-cover" />
                      : <CategoryThumbnail type={product.type} fill />}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{PRODUCT_TYPE_META[product.type]?.label ?? "Digital product"}</p>
                    <Link to={`/products/${product.slug}`} className="mt-1 block truncate text-lg font-semibold hover:text-indigo-700">{product.title}</Link>
                    {creatorName && <p className="mt-1 text-sm text-slate-500">by {creatorName}</p>}
                    <p className="mt-2 text-lg font-bold">{formatPrice(product.price)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                    <Button onClick={() => navigate(`/checkout?product=${encodeURIComponent(product.slug)}`)} className="flex-1 bg-indigo-600 hover:bg-indigo-700 sm:flex-none">
                      Checkout
                    </Button>
                    <Button variant="ghost" onClick={() => dispatch(removeCartItem(product.slug))} className="gap-2 text-slate-500 hover:text-red-600">
                      <Trash2 className="h-4 w-4" /> <span className="sm:hidden">Remove</span>
                    </Button>
                  </div>
                </article>
              ))}
            </section>

            <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold">Order summary</h2>
              <div className="mt-4 flex justify-between text-sm text-slate-600">
                <span>Items ({items.length})</span><span>{formatPrice(subtotal)}</span>
              </div>
              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="flex justify-between text-base font-bold"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
                <p className="mt-3 text-xs leading-5 text-slate-500">Digital products are checked out one at a time. Choose Checkout beside a product; other cart items will stay saved.</p>
              </div>
              <Button variant="outline" onClick={() => navigate("/products")} className="mt-5 w-full">Continue shopping</Button>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}

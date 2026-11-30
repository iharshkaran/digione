import { ArrowUpRight, ShoppingBag, Star } from "lucide-react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addCartItem } from "@/redux/cartSlice";
import type { AppDispatch } from "@/redux/store";
import { CategoryThumbnail, PRODUCT_TYPE_META } from "./Productmeta";
import type { Product } from "./Types";
import { getProductRating } from "@/utils/demoReviews";

interface MarketplaceProductCardProps {
  product: Product;
  creatorName?: string;
  onClick: () => void;
}

const price = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);

export default function MarketplaceProductCard({ product, creatorName, onClick }: MarketplaceProductCardProps) {
  const dispatch = useDispatch<AppDispatch>();
  const rating = getProductRating(product);
  const handleAddToCart = () => {
    dispatch(addCartItem({ product, creatorName }));
    toast.success("Added to cart");
  };

  return (
    <article className="group flex h-full w-full max-w-[320px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-indigo-300 hover:shadow-md">
      <button type="button" onClick={onClick} className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
          {product.thumbnailUrl
            ? <img src={product.thumbnailUrl} alt={product.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
            : <CategoryThumbnail type={product.type} fill />}
          <span className="absolute bottom-3 left-3 rounded-md bg-white/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
            {PRODUCT_TYPE_META[product.type]?.label ?? "Digital product"}
          </span>
        </div>
        <div className="p-4 pb-2">
          <h3 className="line-clamp-2 text-base font-semibold leading-6 text-slate-900 transition group-hover:text-indigo-700">{product.title}</h3>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs" aria-label={rating.reviewCount ? `${rating.averageRating.toFixed(1)} out of 5, ${rating.reviewCount} reviews` : "No reviews yet"}>
            {rating.reviewCount ? (
              <>
                <span className="flex text-amber-400" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((star) => <Star key={star} className={`h-3.5 w-3.5 ${star <= Math.round(rating.averageRating) ? "fill-current" : "text-slate-200"}`} />)}
                </span>
                <span className="font-semibold text-slate-800">{rating.averageRating.toFixed(1)}</span>
                <span className="text-slate-500">({rating.reviewCount})</span>
                {rating.demoOnly && <span className="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700">Demo</span>}
              </>
            ) : <span className="text-slate-400">No reviews yet</span>}
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm leading-5 text-slate-500">{product.description}</p>
          {creatorName && <p className="mt-3 truncate text-xs text-slate-500">by {creatorName}</p>}
          {(product.totalSales ?? 0) > 0 && <p className="mt-1 text-xs text-slate-500">{product.totalSales} sold</p>}
        </div>
      </button>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 p-4 pt-3">
        <span className="text-lg font-bold text-slate-900">{price(product.price)}</span>
        <div className="flex items-center gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={handleAddToCart} aria-label={`Add ${product.title} to cart`} className="h-9 px-2.5">
            <ShoppingBag className="h-4 w-4" />
          </Button>
          <Button type="button" size="sm" onClick={onClick} className="h-9 gap-1 bg-indigo-600 px-3 hover:bg-indigo-700">
            Details <ArrowUpRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </article>
  );
}

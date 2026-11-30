import { ShoppingBag } from "lucide-react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import type { RootState } from "@/redux/store";

export default function CartLink({
  className = "",
  appearance = "button",
}: { className?: string; appearance?: "button" | "nav" } = {}) {
  const count = useSelector((state: RootState) => state.cart.items.length);
  const appearanceClass = appearance === "nav"
    ? "rounded-lg bg-transparent px-3 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    : "rounded-lg border border-slate-200 bg-white px-3 text-slate-700 hover:border-indigo-300 hover:text-indigo-700";
  return (
    <Link
      to="/cart"
      aria-label={`Shopping cart, ${count} ${count === 1 ? "item" : "items"}`}
      className={`relative inline-flex h-10 items-center gap-2 text-sm font-medium transition ${appearanceClass} ${className}`}
    >
      <ShoppingBag className="h-4 w-4" />
      <span className="hidden sm:inline">Cart</span>
      {count > 0 && (
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-xs font-semibold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}

import { CircleX, RotateCcw, ShoppingCart } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface CheckoutCancelledState {
  productSlug?: string;
  productTitle?: string;
  reason?: "failed" | "dismissed";
}

export default function CheckoutCancelledPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state ?? {}) as CheckoutCancelledState;
  const retryPath = state.productSlug ? `/checkout/${encodeURIComponent(state.productSlug)}` : "/cart";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-xl px-4 py-12 sm:px-6 sm:py-20">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <CircleX className="mx-auto h-14 w-14 text-amber-500" />
          <p className="mt-5 text-sm font-semibold uppercase tracking-wider text-amber-700">Checkout not completed</p>
          <h1 className="mt-2 text-2xl font-bold">{state.reason === "failed" ? "Payment could not be completed" : "Payment was cancelled"}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {state.productTitle
              ? `${state.productTitle} is still saved in your cart. You can retry the payment or return to your cart.`
              : "Your checkout did not finish. Your cart items are still saved so you can try again."}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => navigate(retryPath)} className="flex-1 gap-2 bg-indigo-600 hover:bg-indigo-700">
              <RotateCcw className="h-4 w-4" /> Try again
            </Button>
            <Button variant="outline" onClick={() => navigate("/cart")} className="flex-1 gap-2">
              <ShoppingCart className="h-4 w-4" /> Return to cart
            </Button>
          </div>
          <Link to="/help" className="mt-5 inline-block text-sm font-medium text-indigo-600 hover:underline">Need help?</Link>
        </div>
      </section>
    </main>
  );
}

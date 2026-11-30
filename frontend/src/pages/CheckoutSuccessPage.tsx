import { CheckCircle2, PackageCheck } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import type { ProductLinkItem } from "@/components/product/Types";
import ProductResourceAccess from "@/components/product/ProductResourceAccess";

interface CheckoutSuccessState {
  orderId?: string;
  productTitle?: string;
  amount?: number;
  customerEmail?: string;
  links?: ProductLinkItem[];
}

const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);

export default function CheckoutSuccessPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state ?? {}) as CheckoutSuccessState;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-emerald-50 px-6 py-8 text-center sm:px-10">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
            <h1 className="mt-4 text-2xl font-bold">Payment successful</h1>
            <p className="mt-2 text-sm text-slate-600">
              {state.productTitle
                ? `Your purchase of ${state.productTitle} is confirmed.`
                : "Your payment was verified. Your order confirmation will be sent by email."}
            </p>
          </div>

          <div className="space-y-5 p-6 sm:p-8">
            {(state.orderId || state.customerEmail || state.amount !== undefined) && (
              <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                {state.orderId && <div><dt className="text-slate-500">Order reference</dt><dd className="mt-1 break-all font-medium">{state.orderId}</dd></div>}
                {state.amount !== undefined && <div><dt className="text-slate-500">Paid</dt><dd className="mt-1 font-semibold">{formatPrice(state.amount)}</dd></div>}
                {state.customerEmail && <div className="sm:col-span-2"><dt className="text-slate-500">Confirmation sent to</dt><dd className="mt-1 font-medium">{state.customerEmail}</dd></div>}
              </dl>
            )}

            <div>
              <h2 className="flex items-center gap-2 font-semibold"><PackageCheck className="h-5 w-5 text-indigo-600" /> Digital access</h2>
              {state.links?.length ? (
                <div className="mt-3 space-y-2">
                  {state.links.map((item, index) => (
                    <div key={`${item.url}-${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm font-medium text-indigo-700 transition hover:border-indigo-200 hover:bg-indigo-50">
                      <span className="truncate">{item.title || `Resource ${index + 1}`}</span>
                      <ProductResourceAccess link={item} compact />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                  {state.orderId
                    ? "The seller has not attached access links to this order. Check the confirmation email or contact support with your order reference."
                    : "This confirmation was opened without an order session. Check your email for the receipt and product access details."}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-100 pt-5 sm:flex-row">
              <Button onClick={() => navigate("/products")} className="flex-1 bg-indigo-600 hover:bg-indigo-700">Explore more products</Button>
              <Button variant="outline" onClick={() => navigate("/account/orders")} className="flex-1">View my orders</Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

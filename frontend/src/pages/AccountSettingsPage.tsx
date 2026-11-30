import { useState } from "react";
import { ArrowLeft, Check, Database, LockKeyhole, ShoppingBag, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { AppDispatch, RootState } from "@/redux/store";
import { clearCart } from "@/redux/cartSlice";

function getCartPersistencePreference() {
  try {
    return window.localStorage.getItem("sellora-cart-persistence") !== "false";
  } catch {
    return true;
  }
}

export default function AccountSettingsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const cartItems = useSelector((state: RootState) => state.cart.items);
  const [rememberCart, setRememberCart] = useState(getCartPersistencePreference);

  const toggleRememberCart = (enabled: boolean) => {
    try {
      window.localStorage.setItem("sellora-cart-persistence", String(enabled));
      if (enabled) window.localStorage.setItem("sellora-cart", JSON.stringify(cartItems));
      else window.localStorage.removeItem("sellora-cart");
      setRememberCart(enabled);
      toast.success(enabled ? "Cart will be saved on this browser" : "Cart will only stay for this session");
    } catch {
      toast.error("Could not update this browser preference.");
    }
  };

  const clearSavedCart = () => {
    dispatch(clearCart());
    try {
      window.localStorage.removeItem("sellora-cart");
      toast.success("Cart cleared");
    } catch {
      toast.error("Could not clear saved cart data.");
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/account" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Account overview
        </Link>
        <div className="mt-5">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Preferences</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Account settings</h1>
          <p className="mt-2 text-sm text-slate-500">Control account shortcuts and shopping data saved in this browser.</p>
        </div>

        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><ShoppingBag className="h-5 w-5" /></span>
            <div><h2 className="font-semibold">Shopping preferences</h2><p className="mt-1 text-sm text-slate-500">Choose what SelloraAI remembers on this device.</p></div>
          </div>

          <label className="mt-5 flex cursor-pointer items-start justify-between gap-4">
            <span><span className="block font-medium">Remember my cart</span><span className="mt-1 block text-sm leading-5 text-slate-500">Keep cart items saved in this browser between visits. This preference is stored only on this device.</span></span>
            <input type="checkbox" checked={rememberCart} onChange={(event) => toggleRememberCart(event.target.checked)} className="peer sr-only" />
            <span aria-hidden="true" className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${rememberCart ? "bg-indigo-600" : "bg-slate-300"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${rememberCart ? "left-6" : "left-1"}`} /></span>
          </label>

          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3"><Database className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" /><div><p className="font-medium">Clear saved cart</p><p className="mt-1 text-sm text-slate-500">Remove all items currently in your cart on this device. ({cartItems.length} {cartItems.length === 1 ? "item" : "items"})</p></div></div>
            <Button variant="outline" onClick={clearSavedCart} disabled={cartItems.length === 0} className="shrink-0">Clear cart</Button>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="font-semibold">Account shortcuts</h2>
          <div className="mt-4 divide-y divide-slate-100">
            <Link to="/account/profile" className="flex items-center justify-between gap-4 py-4 hover:text-indigo-700"><span className="flex items-center gap-3"><UserRound className="h-5 w-5 text-slate-400" /><span><span className="block font-medium">Profile</span><span className="mt-0.5 block text-sm text-slate-500">Update your account name and review your details.</span></span></span><Check className="h-4 w-4 text-slate-300" /></Link>
            <Link to="/account/security" className="flex items-center justify-between gap-4 py-4 hover:text-indigo-700"><span className="flex items-center gap-3"><LockKeyhole className="h-5 w-5 text-slate-400" /><span><span className="block font-medium">Security</span><span className="mt-0.5 block text-sm text-slate-500">Password reset and sign-in session controls.</span></span></span><Check className="h-4 w-4 text-slate-300" /></Link>
          </div>
        </section>
      </section>
    </main>
  );
}

import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CategoryThumbnail, PRODUCT_TYPE_META } from "@/components/product/Productmeta";
import { usePublicPartners, usePublicProducts } from "@/hooks/usePublicData";
import { removeCartItem } from "@/redux/cartSlice";
import type { AppDispatch, RootState } from "@/redux/store";
import api from "@/utils/axios";

const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);

export default function CheckoutPage() {
  usePublicProducts();
  usePublicPartners();
  const { slug: routeSlug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const cartItems = useSelector((state: RootState) => state.cart.items);
  const products = useSelector((state: RootState) => state.publicProducts.products);
  const creators = useSelector((state: RootState) => state.publicPartners.partners);
  const user = useSelector((state: RootState) => state.user.user);
  const requestedSlug = routeSlug ?? searchParams.get("product") ?? cartItems[0]?.product.slug;
  const selectedCartItem = cartItems.find((item) => item.product.slug === requestedSlug);
  const product = selectedCartItem?.product ?? products.find((item) => item.slug === requestedSlug);
  const creator = useMemo(
    () => product ? creators.find((item) => item._id === product.partnerId) : undefined,
    [creators, product],
  );
  const [customerName, setCustomerName] = useState(user?.name ?? "");
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? "");
  const [processing, setProcessing] = useState(false);

  const handleCheckout = async () => {
    if (!product || !creator || !product._id) {
      toast.error("This product is not available for checkout right now.");
      return;
    }
    if (!customerName.trim() || !customerEmail.trim()) {
      toast.error("Enter your name and email to continue.");
      return;
    }
    if (!creator.email) {
      toast.error("Seller payment details are unavailable for this product.");
      return;
    }

    try {
      setProcessing(true);
      const { data } = await api.post("/api/order/create", {
        productId: product._id,
        partnerId: product.partnerId,
        amount: product.price,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        partnerEmail: creator.email,
        productTitle: product.title,
        links: product.links ?? [],
      });

      if (!data.success) throw new Error("Could not create payment order.");
      let checkoutFinished = false;
      const razorpay = new window.Razorpay({
        key: data.key,
        amount: data.amount * 100,
        currency: "INR",
        name: "SelloraAI",
        description: product.title,
        order_id: data.razorpayOrderId,
        prefill: { name: customerName.trim(), email: customerEmail.trim() },
        theme: { color: "#4f46e5" },
        modal: {
          ondismiss: () => {
            setProcessing(false);
            if (checkoutFinished) return;
            checkoutFinished = true;
            navigate("/checkout/cancelled", {
              replace: true,
              state: { productSlug: product.slug, productTitle: product.title, reason: "dismissed" },
            });
          },
        },
        handler: async (response) => {
          checkoutFinished = true;
          try {
            const verify = await api.post("/api/order/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (!verify.data.success) throw new Error("Payment verification failed.");

            await Promise.allSettled([
              api.patch("/api/publicProduct/update-sale", { productId: product._id, amount: product.price }),
              api.patch("/api/auth/update-sale", { partnerId: product.partnerId, amount: product.price }),
            ]);
            dispatch(removeCartItem(product.slug));
            navigate("/checkout/success", {
              replace: true,
              state: {
                orderId: verify.data.order?._id ?? data.orderId,
                productTitle: product.title,
                amount: product.price,
                customerEmail: customerEmail.trim(),
                links: verify.data.order?.links ?? product.links ?? [],
              },
            });
            toast.success("Payment successful");
          } catch (error) {
            console.error("Checkout verification error:", error);
            toast.error("Payment was received, but confirmation failed. Contact support with your payment receipt.");
          } finally {
            setProcessing(false);
          }
        },
      });

      razorpay.on("payment.failed", () => {
        checkoutFinished = true;
        setProcessing(false);
        navigate("/checkout/cancelled", {
          replace: true,
          state: { productSlug: product.slug, productTitle: product.title, reason: "failed" },
        });
      });
      razorpay.open();
    } catch (error) {
      console.error("Checkout error:", error);
      toast.error(error instanceof Error ? error.message : "Unable to start checkout.");
      setProcessing(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/cart" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Back to cart
        </Link>

        {!product ? (
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-2xl font-bold">Choose a product to check out</h1>
            <p className="mt-2 text-sm text-slate-500">Add a product to your cart, then return here to complete your purchase.</p>
            <Button onClick={() => navigate("/products")} className="mt-5 bg-indigo-600 hover:bg-indigo-700">Explore products</Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
              <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Secure checkout</p>
              <h1 className="mt-2 text-2xl font-bold">Complete your purchase</h1>
              <p className="mt-2 text-sm text-slate-500">Enter where we should send your order confirmation and digital access.</p>

              <div className="mt-7 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="checkout-name">Full name</Label>
                  <Input id="checkout-name" autoComplete="name" value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Your name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkout-email">Email address</Label>
                  <Input id="checkout-email" type="email" autoComplete="email" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} placeholder="you@example.com" />
                </div>
              </div>

              <div className="mt-6 flex items-start gap-3 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-900">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                <p>Payment is processed securely by Razorpay. Your payment details are handled by Razorpay.</p>
              </div>

              <Button onClick={handleCheckout} disabled={processing || !creator} className="mt-6 h-12 w-full gap-2 bg-indigo-600 text-base hover:bg-indigo-700">
                <LockKeyhole className="h-4 w-4" /> {processing ? "Opening secure payment…" : `Pay ${formatPrice(product.price)}`}
              </Button>
              <p className="mt-3 text-center text-xs text-slate-500">Digital products are checked out one at a time.</p>
            </section>

            <aside className="h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="h-44 bg-slate-100">
                {product.thumbnailUrl
                  ? <img src={product.thumbnailUrl} alt={product.title} className="h-full w-full object-cover" />
                  : <CategoryThumbnail type={product.type} fill />}
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{PRODUCT_TYPE_META[product.type]?.label ?? "Digital product"}</p>
                <h2 className="mt-1 text-lg font-semibold">{product.title}</h2>
                {creator && <p className="mt-1 text-sm text-slate-500">by {creator.name}</p>}
                <div className="mt-5 flex justify-between border-t border-slate-100 pt-4 text-base font-bold"><span>Total</span><span>{formatPrice(product.price)}</span></div>
              </div>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}

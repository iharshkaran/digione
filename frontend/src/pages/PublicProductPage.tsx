import { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  ShoppingCart,
  Lock,
  Link2,
  ShieldCheck,
  Infinity as InfinityIcon,
  Star,
  User,
  AlertTriangle,
  ExternalLink,
  Sparkles,
  BadgeCheck,
  Download,
  Eye,
  Images,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { CategoryIcon, CategoryThumbnail, PRODUCT_TYPE_META } from "@/components/product/Productmeta";
import MarketplaceProductCard from "@/components/product/MarketplaceProductCard";
import ProductResourceAccess from "@/components/product/ProductResourceAccess";
import type { Product, ProductLinkItem } from "@/components/product/Types";
import type { IUser } from "@/App";
import { toast } from "sonner";
import api from "@/utils/axios";
import { usePublicPartners, usePublicProducts } from "@/hooks/usePublicData";
import { addCartItem, removeCartItem } from "@/redux/cartSlice";
import { setPublicProducts } from "@/redux/publicProductSlice";
import type { AppDispatch } from "@/redux/store";
import { getDemoReviews } from "@/utils/demoReviews";

function getVideoEmbedUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase();
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      const id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts)\/([^/?]+)/)?.[1];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (["vimeo.com", "www.vimeo.com"].includes(host)) {
      const id = url.pathname.match(/^\/(\d+)/)?.[1];
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function getSafeExternalUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function asLines(value?: string) {
  return (value ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

// Loosely typed selector shape — adjust to your real RootState if you prefer.
interface RootStateShape {
  publicProducts: { products: Product[] };
  publicPartners: { partners: IUser[] };
  user: { user: IUser | null };
}

interface ProductReview {
  reviewerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
  updatedAt: string;
  demoOnly?: boolean;
}

interface ReviewEligibility {
  canReview: boolean;
  verifiedPurchase: boolean;
  review: { rating: number; comment: string } | null;
}

export default function PublicProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();
  const [previewHidden, setPreviewHidden] = useState(false);
usePublicPartners()
usePublicProducts()
  const products = useSelector(
    (state: RootStateShape) =>
      state.publicProducts.products
  );

  const partners = useSelector(
    (state: RootStateShape) =>
      state.publicPartners.partners
  );
  const user = useSelector((state: RootStateShape) => state.user.user);
  const previewWatermark = user?.email || "SelloraAI Preview";

  useEffect(() => {
    const syncVisibility = () => setPreviewHidden(document.hidden);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  // ==============================
  // ALL HOOKS
  // ==============================

  const [isBuyOpen, setIsBuyOpen] =
    useState(false);

  const [buyerName, setBuyerName] =
    useState("");

  const [buyerEmail, setBuyerEmail] =
    useState("");

  const [isProcessing, setIsProcessing] =
    useState(false);

  const [purchasedLinks, setPurchasedLinks] =
    useState<ProductLinkItem[] | null>(null);

  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewSummary, setReviewSummary] = useState({ averageRating: 0, reviewCount: 0, demoReviewCount: 0, demoOnly: false });
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewEligibility, setReviewEligibility] = useState<ReviewEligibility | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // ==============================
  // DATA
  // ==============================

  const product = products.find(
    (p) => p.slug === slug
  );

  useEffect(() => {
    if (!product?._id) return;
    let active = true;

    setReviewsLoading(true);
    api.get(`/api/publicProduct/${product._id}/reviews`)
      .then(({ data }) => {
        if (!active || !data.success) return;
        const savedReviews = data.reviews ?? [];
        const savedSummary = data.summary ?? { averageRating: 0, reviewCount: 0, demoReviewCount: 0 };
        if (import.meta.env.DEV && !savedSummary.reviewCount) {
          const samples = getDemoReviews(product);
          setReviews(samples.map((review) => ({ ...review, updatedAt: review.createdAt })));
          setReviewSummary({ averageRating: 14 / 3, reviewCount: samples.length, demoReviewCount: samples.length, demoOnly: true });
        } else {
          setReviews(savedReviews);
          setReviewSummary({ ...savedSummary, demoOnly: (savedSummary.demoReviewCount ?? 0) > 0 });
        }
      })
      .catch(() => {
        if (active) {
          setReviews([]);
          setReviewSummary({ averageRating: 0, reviewCount: 0, demoReviewCount: 0, demoOnly: false });
        }
      })
      .finally(() => { if (active) setReviewsLoading(false); });

    if (!user) {
      setReviewEligibility(null);
      setEligibilityLoading(false);
      setReviewRating(0);
      setReviewComment("");
      return () => { active = false; };
    }

    setEligibilityLoading(true);
    api.get(`/api/product/${product._id}/reviews/eligibility`)
      .then(({ data }) => {
        if (!active) return;
        const eligibility = { canReview: Boolean(data.canReview), verifiedPurchase: Boolean(data.verifiedPurchase), review: data.review ?? null };
        setReviewEligibility(eligibility);
        setReviewRating(eligibility.review?.rating ?? 0);
        setReviewComment(eligibility.review?.comment ?? "");
      })
      .catch(() => { if (active) setReviewEligibility({ canReview: false, verifiedPurchase: false, review: null }); })
      .finally(() => { if (active) setEligibilityLoading(false); });

    return () => { active = false; };
  }, [product?._id, user?._id]);

  useEffect(() => {
    if (searchParams.get("checkout") === "1" && product) navigate(`/checkout/${product.slug}`, { replace: true });
  }, [product, searchParams, navigate]);

  const creator = product
    ? partners.find(
      (p) => p._id === product.partnerId
    )
    : undefined;

  const isProductAvailable =
    !!product &&
    !!creator &&
    creator.isActive === true;
  const previewImages = (product?.previewImages ?? []).filter((image) => Boolean(getSafeExternalUrl(image)));
  const demoLink = getSafeExternalUrl(product?.demoUrl);
  const demoVideoEmbed = getVideoEmbedUrl(product?.demoUrl);
  const sampleLink = getSafeExternalUrl(product?.sampleDownloadUrl);
  const creatorProducts = products.filter((item) => item._id !== product?._id && item.partnerId === product?.partnerId).slice(0, 3);
  const similarProducts = products
    .filter((item) => item._id !== product?._id && item.partnerId !== product?.partnerId && item.type === product?.type)
    .slice(0, 3);
  const recommendations = similarProducts.length ? similarProducts : products
    .filter((item) => item._id !== product?._id && item.partnerId !== product?.partnerId)
    .slice(0, 3);

  // ==============================
  // CONDITIONAL RETURN
  // ==============================

  if (!isProductAvailable) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm">

          <div className="mx-auto h-14 w-14 rounded-full bg-amber-50 flex items-center justify-center">
            <AlertTriangle className="h-7 w-7 text-amber-500" />
          </div>

          <h1 className="mt-5 text-xl font-semibold text-slate-900">
            Product Unavailable
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            This product or its creator is currently unavailable.
            Please explore other products on SelloraAI.
          </p>

          <Button
            onClick={() => navigate("/")}
            className="mt-6 bg-indigo-600 hover:bg-indigo-700"
          >
            Back to Marketplace
          </Button>

        </div>
      </div>
    );
  }

  // From here product is guaranteed to exist
  const typeMeta =
    PRODUCT_TYPE_META[product.type];
  const handlePay = async () => {
    if (!buyerName.trim() || !buyerEmail.trim()) {
      toast.error("Please enter your name and email.");
      return;
    }

    try {
      setIsProcessing(true);


      // ==============================
      // CREATE ORDER
      // ==============================

      const { data } = await api.post(
        "/api/order/create",
        {
          productId: product._id,

          partnerId:
            product.partnerId,

          amount:
            product.price,

          customerName:
            buyerName,

          customerEmail:
            buyerEmail,


          // partner email for notification
          partnerEmail:
            creator?.email,


          productTitle:
            product.title,


          links:
            product.links
        }
      );


      if (!data.success) {
        toast.error("Order creation failed");
        return;
      }



      // ==============================
      // RAZORPAY OPTIONS
      // ==============================


      const options = {

        key:
          data.key,


        amount:
          data.amount * 100,


        currency:
          "INR",


        name:
          "SelloraAI",


        description:
          product.title,


        order_id:
          data.razorpayOrderId,


        prefill: {
          name:
            buyerName,

          email:
            buyerEmail
        },


        theme: {
          color: "#4f46e5"
        },


        handler:
          async function (response: any) {


            try {


              // ==============================
              // VERIFY PAYMENT
              // ==============================


              const verifyResponse =
                await api.post(
                  "/api/order/verify",
                  {

                    razorpay_order_id:
                      response.razorpay_order_id,


                    razorpay_payment_id:
                      response.razorpay_payment_id,


                    razorpay_signature:
                      response.razorpay_signature

                  }
                );



              if (
                verifyResponse.data.success
              ) {

                toast.success(
                  "Payment successful"
                );

                await api.patch(
                  "/api/publicProduct/update-sale",
                  {
                    productId: product._id,

                    amount: product.price
                  }
                );

                dispatch(removeCartItem(product.slug));

                await api.patch(
                  "/api/auth/update-sale",
                  {
                    partnerId: product.partnerId,

                    amount: product.price
                  }
                );



                // Unlock links

                setPurchasedLinks(
                  product.links ?? []
                );


                setIsBuyOpen(false);

              }


            }
            catch (error) {

              console.log(
                "Verify error",
                error
              );

              toast.error(
                "Payment verification failed"
              );

            }
            finally {

              setIsProcessing(false);

            }

          }

      };



      const razorpay =
        new window.Razorpay(options);



      razorpay.on(
        "payment.failed",
        function () {
          toast.error(
            "Payment failed"
          );

          setIsProcessing(false);
        }
      );


      razorpay.open();


    }
    catch (error: any) {

      console.log(
        "Payment error",
        error
      );


      toast.error(
        error.response?.data?.message ||
        "Payment failed"
      );


      setIsProcessing(false);

    }
  };


  const handleDownload = async (url: string) => {
    try {
      const response = await api.post(
        "/api/publicProduct/download",
        { url },
        {
          responseType: "blob",
        }
      );

      const blobUrl = window.URL.createObjectURL(response.data);

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = "product";
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      toast.error("Download failed");
    }
  };

  const handleSubmitReview = async () => {
    if (!product._id || !reviewRating || !reviewComment.trim()) {
      toast.error("Choose a star rating and write a short review.");
      return;
    }
    setReviewSubmitting(true);
    try {
      const { data } = await api.post(`/api/product/${product._id}/reviews`, {
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      if (!data.success) throw new Error(data.message ?? "Could not save your review.");

      const refreshed = await api.get(`/api/publicProduct/${product._id}/reviews`);
      setReviews(refreshed.data.reviews ?? []);
      setReviewSummary(refreshed.data.summary ?? { averageRating: 0, reviewCount: 0 });
      const savedSummary = refreshed.data.summary ?? { averageRating: 0, reviewCount: 0 };
      dispatch(setPublicProducts(products.map((item) => item._id === product._id
        ? { ...item, averageRating: savedSummary.averageRating, reviewCount: savedSummary.reviewCount }
        : item)));
      setReviewEligibility({ canReview: true, verifiedPurchase: Boolean(data.review?.verifiedPurchase), review: { rating: reviewRating, comment: reviewComment.trim() } });
      toast.success("Your review is live.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? error?.message ?? "Could not save your review.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}

      {/* Main content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          {/* Hero / buy card */}
          <div className="relative overflow-hidden rounded-2xl border bg-white shadow-sm">
            {/* Full-width thumbnail banner, fills the box like a product photo */}
            <div className="relative h-44 sm:h-64 md:h-80 w-full">
              {product.thumbnailUrl ? <img src={product.thumbnailUrl} alt={product.title} className="h-full w-full object-cover" /> : <CategoryThumbnail type={product.type} fill showIconBadge className="rounded-none" />}
            </div>

            <div className="p-6 sm:p-8 md:p-12 text-center">
              <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-full px-3 py-1 mb-3 uppercase">
                <Sparkles className="h-3 w-3" />
                {typeMeta?.label ?? product.type}
              </span>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900">
                {product.title}
              </h1>
              <p className="text-slate-500 mt-2 text-sm sm:text-base max-w-xl mx-auto">
                {product.description}
              </p>

              <p className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 mt-5 sm:mt-7">
                ₹{product.price}
              </p>

              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                <Button
                  onClick={() => {
                    dispatch(addCartItem({ product, creatorName: creator?.name }));
                    toast.success("Added to cart");
                  }}
                  size="lg"
                  variant="outline"
                  className="gap-2"
                >
                  <ShoppingCart className="h-4 w-4" /> Add to cart
                </Button>
                <Button
                  onClick={() => navigate(`/checkout/${product.slug}`)}
                  size="lg"
                  className="gap-2 bg-indigo-600 px-10 shadow-md shadow-indigo-200 hover:bg-indigo-700"
                >
                  <ShoppingCart className="h-4 w-4" /> Buy Now
                </Button>
              </div>
            </div>
          </div>

          {(previewImages.length || demoLink || sampleLink) ? (
            <section className="rounded-2xl border bg-white p-6 sm:p-8" aria-labelledby="product-preview-title">
              <div className="mb-5 flex items-center gap-2 border-b pb-3">
                <Images className="h-5 w-5 text-indigo-600" />
                <div>
                  <h2 id="product-preview-title" className="text-base font-semibold text-slate-900">Product preview</h2>
                  <p className="mt-0.5 text-sm text-slate-500">Take a look before you buy.</p>
                </div>
              </div>

              <p className="mb-4 flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-indigo-600" /> Preview protection is active. Watermarks discourage copying; device screenshots and recordings may still be possible.
              </p>

              {!!previewImages.length && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {previewImages.map((image, index) => (
                    <div key={`${image}-${index}`} onContextMenu={(event) => event.preventDefault()} className="group relative overflow-hidden rounded-xl border bg-slate-50 select-none">
                      <img src={getSafeExternalUrl(image) ?? ""} alt={`${product.title} preview screenshot ${index + 1}`} loading="lazy" draggable={false} className={`aspect-video w-full object-cover transition duration-200 ${previewHidden ? "blur-xl" : "group-hover:scale-[1.02]"}`} />
                      {!previewHidden && <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-2 place-items-center gap-4 overflow-hidden p-4 text-center text-xs font-semibold tracking-wide text-white/70 [text-shadow:0_1px_4px_rgba(0,0,0,0.9)] sm:text-sm">
                        {Array.from({ length: 6 }, (_, markIndex) => <span key={markIndex} className="rotate-[24deg] break-all">{previewWatermark}</span>)}
                      </div>}
                      {previewHidden && <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 px-4 text-center text-sm font-medium text-white">Preview hidden while you are away</div>}
                    </div>
                  ))}
                </div>
              )}

              {demoLink && (
                <div className={previewImages.length ? "mt-5" : ""}>
                  {demoVideoEmbed ? (
                    <div onContextMenu={(event) => event.preventDefault()} className="relative aspect-video overflow-hidden rounded-xl bg-slate-950">
                      <iframe
                        src={demoVideoEmbed}
                        title={`${product.title} demo video`}
                        className={`h-full w-full ${previewHidden ? "blur-xl" : ""}`}
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                      />
                      {!previewHidden && <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-2 place-items-center gap-4 overflow-hidden p-4 text-center text-xs font-semibold tracking-wide text-white/70 [text-shadow:0_1px_4px_rgba(0,0,0,0.9)] sm:text-sm">
                        {Array.from({ length: 6 }, (_, markIndex) => <span key={markIndex} className="rotate-[24deg] break-all">{previewWatermark}</span>)}
                      </div>}
                      {previewHidden && <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 px-4 text-center text-sm font-medium text-white">Preview hidden while you are away</div>}
                    </div>
                  ) : (
                    <a href={demoLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 px-4 py-2.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50">
                      <Play className="h-4 w-4" /> Open live demo <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              )}

              {sampleLink && (
                <a href={sampleLink} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                  <Download className="h-4 w-4" /> Download free sample
                </a>
              )}
            </section>
          ) : null}

          {/* About */}
          <div className="rounded-2xl border bg-white p-6 sm:p-8">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 border-b pb-3 mb-4">
              About this {typeMeta?.label ?? "Product"}
            </h2>
            <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
              {product.description}
            </p>
          </div>

          {(product.includedFiles || product.fileFormats || product.features || product.compatibility || product.setupInstructions) && (
            <section className="rounded-2xl border bg-white p-6 sm:p-8" aria-labelledby="whats-included-title">
              <h2 id="whats-included-title" className="mb-5 border-b pb-3 text-lg font-semibold text-slate-900">What&apos;s included</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {asLines(product.includedFiles).length > 0 && <div><h3 className="text-sm font-semibold text-slate-800">Files &amp; deliverables</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{asLines(product.includedFiles).map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
                {product.fileFormats && <div><h3 className="text-sm font-semibold text-slate-800">File formats</h3><p className="mt-2 text-sm text-slate-600">{product.fileFormats}</p></div>}
                {asLines(product.features).length > 0 && <div><h3 className="text-sm font-semibold text-slate-800">Features</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{asLines(product.features).map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
                {product.compatibility && <div><h3 className="text-sm font-semibold text-slate-800">Compatibility</h3><p className="mt-2 text-sm text-slate-600">{product.compatibility}</p></div>}
                {product.setupInstructions && <div className="sm:col-span-2"><h3 className="text-sm font-semibold text-slate-800">Setup instructions</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">{product.setupInstructions}</p></div>}
              </div>
            </section>
          )}

          {/* Included resources */}
          <div className="rounded-2xl border bg-white p-6 sm:p-8">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2 mb-4">
              <Link2 className="h-4 w-4 text-indigo-600" />
              Included Resources
            </h2>

            {purchasedLinks && (
              <div className="mb-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <p>
                  Your payment is successful. Open or download your purchased resources below.
                </p>
              </div>
            )}

            <div className="space-y-3">
              {(product.links ?? []).map((link, index) => {
                const unlocked = purchasedLinks?.[index];

                return (
                  <div
                    key={`${link.title}-${index}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 rounded-lg border bg-slate-50 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 shrink-0 rounded-md bg-white border flex items-center justify-center text-slate-400">
                        {unlocked ? (
                          (unlocked.accessMode ?? link.accessMode ?? "view") === "view"
                            ? <Eye className="h-4 w-4 text-indigo-600" />
                            : <ExternalLink className="h-4 w-4 text-indigo-600" />
                        ) : (
                          <Link2 className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{link.title}</p>
                        {!unlocked && (
                          <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                            <Lock className="h-3 w-3" />
                            Purchase this product to access resources
                          </p>
                        )}
                        
                      </div>
                    </div>

                    {unlocked ? (
                      <ProductResourceAccess
                        link={{ ...unlocked, accessMode: unlocked.accessMode ?? link.accessMode ?? "view" }}
                        onDownload={handleDownload}
                      />
                    ) : (
                      <Button size="sm" disabled className="shrink-0 w-full sm:w-auto">
                        Included after purchase
                      </Button>
                    )}
                  </div>
                );
              })}

              {(!product.links || product.links.length === 0) && (
                <p className="text-sm text-slate-400">No resources listed for this product.</p>
              )}
            </div>
          </div>

          {(product.faqs?.some((faq) => faq.question && faq.answer) || product.supportEmail || product.updatesPolicy || product.refundPolicy) && (
            <section className="rounded-2xl border bg-white p-6 sm:p-8" aria-labelledby="faq-support-title">
              <h2 id="faq-support-title" className="mb-5 border-b pb-3 text-lg font-semibold text-slate-900">FAQ &amp; support</h2>
              {product.faqs?.filter((faq) => faq.question && faq.answer).map((faq, index) => (
                <details key={`${faq.question}-${index}`} className="border-b py-3 last:border-b-0">
                  <summary className="cursor-pointer text-sm font-medium text-slate-800">{faq.question}</summary>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">{faq.answer}</p>
                </details>
              ))}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {(product.supportEmail || creator?.email) && <div className="rounded-lg bg-slate-50 p-4"><h3 className="text-sm font-semibold text-slate-800">Need help?</h3><a href={`mailto:${product.supportEmail || creator?.email}`} className="mt-1 inline-block break-all text-sm text-indigo-700 hover:underline">{product.supportEmail || creator?.email}</a></div>}
                {product.updatesPolicy && <div className="rounded-lg bg-slate-50 p-4"><h3 className="text-sm font-semibold text-slate-800">Updates</h3><p className="mt-1 whitespace-pre-line text-sm text-slate-600">{product.updatesPolicy}</p></div>}
                {product.refundPolicy && <div className="rounded-lg bg-slate-50 p-4"><h3 className="text-sm font-semibold text-slate-800">Refund policy</h3><p className="mt-1 whitespace-pre-line text-sm text-slate-600">{product.refundPolicy}</p></div>}
              </div>
            </section>
          )}

          {/* Product reviews */}
          <section className="rounded-2xl border bg-white p-6 sm:p-8" aria-labelledby="product-reviews-title">
            <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="product-reviews-title" className="text-lg font-semibold text-slate-900">Ratings &amp; reviews</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {reviewSummary.demoOnly ? "Includes clearly marked demo reviews for testing; these are not real customer feedback." : "Ratings and feedback from our community."}
                </p>
              </div>
              <div className="flex items-center gap-3" aria-label={`${reviewSummary.averageRating} out of 5 stars, ${reviewSummary.reviewCount} reviews`}>
                <span className="text-3xl font-bold text-slate-900">
                  {reviewSummary.reviewCount ? reviewSummary.averageRating.toFixed(1) : "—"}
                </span>
                <div>
                  <div className="flex text-amber-400" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} className={`h-4 w-4 ${star <= Math.round(reviewSummary.averageRating) ? "fill-current" : "text-slate-200"}`} />
                    ))}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {reviewSummary.reviewCount} {reviewSummary.reviewCount === 1 ? "review" : "reviews"}
                    {reviewSummary.demoOnly && <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700">Demo</span>}
                  </p>
                </div>
              </div>
            </div>

            {user ? (
              eligibilityLoading ? (
                <p className="py-5 text-sm text-slate-500">Checking review access…</p>
              ) : reviewEligibility?.canReview ? (
                <div className="my-5 rounded-xl bg-indigo-50/70 p-4 sm:p-5">
                  <h3 className="font-semibold text-slate-900">
                    {reviewEligibility.review ? "Update your review" : "Share your experience"}
                  </h3>
                  <div className="mt-3 flex items-center gap-1" role="group" aria-label="Choose a star rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                        aria-pressed={reviewRating === star}
                        className="rounded p-1 text-amber-400 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        <Star className={`h-6 w-6 ${star <= reviewRating ? "fill-current" : "text-slate-300"}`} />
                      </button>
                    ))}
                    <span className="ml-2 text-sm text-slate-600">{reviewRating ? `${reviewRating} / 5` : "Select a rating"}</span>
                  </div>
                  <label htmlFor="product-review-comment" className="sr-only">Write your review</label>
                  <textarea
                    id="product-review-comment"
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value.slice(0, 1000))}
                    placeholder="What did you think of this product?"
                    maxLength={1000}
                    rows={4}
                    className="mt-3 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                  <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-slate-500">{reviewEligibility.verifiedPurchase ? "Verified purchase" : "Signed-in reviewer"} · {reviewComment.length}/1000</p>
                    <Button onClick={handleSubmitReview} disabled={reviewSubmitting} className="bg-indigo-600 hover:bg-indigo-700">
                      {reviewSubmitting ? "Saving…" : reviewEligibility.review ? "Update review" : "Submit review"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="my-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  Sign in to rate and review this product. A purchase is not required.
                </div>
              )
            ) : (
              <div className="my-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-600">Sign in to rate and review this product.</p>
                <Button variant="outline" onClick={() => navigate("/?auth=login")} className="shrink-0">Sign in</Button>
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {reviewsLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">Loading reviews…</p>
              ) : reviews.length ? (
                reviews.map((review, index) => (
                  <article key={`${review.createdAt}-${index}`} className="py-5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                          {review.reviewerName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{review.reviewerName}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(review.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="flex text-amber-400" aria-label={`${review.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((star) => <Star key={star} className={`h-4 w-4 ${star <= review.rating ? "fill-current" : "text-slate-200"}`} />)}
                        </div>
                        {review.demoOnly ? (
                          <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">Demo review</span>
                        ) : review.verifiedPurchase && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" />Verified buyer</span>}
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{review.comment}</p>
                  </article>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-slate-500">No reviews yet. Sign in to be the first to share feedback.</p>
              )}
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-4 sm:space-y-6">
          {/* Creator card */}
          <div className="rounded-2xl border bg-white p-5 sm:p-6 text-center">
            <div className="h-16 w-16 mx-auto rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-xl font-semibold">
              {creator?.name ? creator.name.charAt(0).toUpperCase() : <User className="h-7 w-7" />}
            </div>
            <h3 className="font-semibold text-slate-900 mt-3">{creator?.name ?? "Creator"}</h3>
            <p className="text-xs font-medium text-slate-400 tracking-wide uppercase mt-0.5">
              Creator
            </p>
            {creator?.partnerProfile?.bio && (
              <div className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-sm italic text-slate-500">
                &quot;{creator?.partnerProfile?.bio}&quot;
              </div>
            )}
            <Button
              variant="outline"
              className="w-full mt-4"
              disabled={!creator}
              onClick={() => creator && navigate(`/creators/${creator?.partnerProfile?.slug}`)}
            >
              View Profile
            </Button>
          </div>

          {/* Trust features */}
          <div className="rounded-2xl border bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <Star className="h-4 w-4 text-indigo-600" />
              High Quality Content
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <InfinityIcon className="h-4 w-4 text-indigo-600" />
              Lifetime Access
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              Secure Checkout
            </div>
          </div>
        </div>
      </div>

      {creatorProducts.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6 lg:px-8" aria-labelledby="creator-products-title">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div><h2 id="creator-products-title" className="text-xl font-bold text-slate-900">More from {creator?.name}</h2><p className="mt-1 text-sm text-slate-500">More products from this creator.</p></div>
            {creator?.partnerProfile?.slug && <Button variant="outline" onClick={() => navigate(`/creators/${creator.partnerProfile?.slug}`)}>View creator</Button>}
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{creatorProducts.map((item) => <MarketplaceProductCard key={item._id} product={item} creatorName={creator?.name} onClick={() => navigate(`/products/${item.slug}`)} />)}</div>
        </section>
      )}

      {recommendations.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 lg:px-8" aria-labelledby="related-products-title">
          <div className="mb-5"><h2 id="related-products-title" className="text-xl font-bold text-slate-900">Similar products</h2><p className="mt-1 text-sm text-slate-500">You may also like these products.</p></div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{recommendations.map((item) => <MarketplaceProductCard key={item._id} product={item} creatorName={partners.find((partner) => partner._id === item.partnerId)?.name} onClick={() => navigate(`/products/${item.slug}`)} />)}</div>
        </section>
      )}

      {/* Buy Now modal */}
      <Dialog open={isBuyOpen} onOpenChange={setIsBuyOpen}>
        <DialogContent className="overflow-hidden p-0 w-[92vw] sm:w-full rounded-xl">
          <div className="bg-gradient-to-br from-indigo-600 to-indigo-500 px-5 sm:px-6 py-5 sm:py-6 text-white">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <CategoryIcon type={product.type} size="sm" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold truncate">{product.title}</p>
                <p className="text-indigo-100 text-sm">₹{product.price}</p>
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-6 pt-5">
            <DialogHeader>
              <DialogTitle>Complete your purchase</DialogTitle>
              <DialogDescription>
                Enter your details below to continue to payment.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="space-y-4 px-5 sm:px-6 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="buyerName">
                Full Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="buyerName"
                placeholder="Enter your name"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="buyerEmail">
                Email <span className="text-red-500">*</span>
              </Label>
              <Input
                id="buyerEmail"
                type="email"
                placeholder="you@example.com"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
              />
            </div>

            <div className="flex items-start gap-2 rounded-md bg-indigo-50 px-3 py-2.5 text-xs text-indigo-700">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Secure payment powered by Razorpay. Your card and UPI details are handled by
                Razorpay and never stored on our servers.
              </span>
            </div>
          </div>

          <DialogFooter className="px-5 sm:px-6 pb-5 sm:pb-6 flex-col sm:flex-row gap-2 sm:gap-2">
            <Button
              variant="outline"
              onClick={() => setIsBuyOpen(false)}
              disabled={isProcessing}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              onClick={handlePay}
              disabled={isProcessing}
              className="bg-indigo-600 hover:bg-indigo-700 gap-2 w-full sm:w-auto"
            >
              <ShoppingCart className="h-4 w-4" />
              {isProcessing ? "Processing..." : `Pay ₹${product.price}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

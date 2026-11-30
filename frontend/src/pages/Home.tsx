import { useEffect, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    GraduationCap,
    Code2,
    LayoutTemplate,
    BookOpen,
    MessageSquare,
    type LucideIcon,
    Contact,
    Search,
    ArrowRight,
    ShieldCheck,
    Zap,
    Store,
    Eye,
    EyeOff,
} from "lucide-react";
import heroImage from "../assets/image.png";
import logo from "../assets/logo.png";
import { FcGoogle } from "react-icons/fc";
import { signInWithPopup } from "firebase/auth";
import { auth, provider } from "@/utils/firebase";
import api from "@/utils/axios";

import { useDispatch, useSelector } from "react-redux";
import { type AppDispatch, type RootState } from "@/redux/store";
import { setUser } from "@/redux/userSlice";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import type { IAdmin } from "@/App";
import type { Product } from "@/components/product/Types";
import MarketplaceProductCard from "@/components/product/MarketplaceProductCard";
import { Input } from "@/components/ui/input";

// ---------------------------------------------
// Types
// ---------------------------------------------
interface Category {
    title: string;
    icon: LucideIcon;
    // AI Prompts jaisa highlighted card (indigo text/border)
}

interface Step {
    number: number;
    title: string;
    desc: string;
}

// ---------------------------------------------
// Data (isko change karke apna content daal sakte ho)
// ---------------------------------------------
const categories: Category[] = [
    { title: "Courses", icon: GraduationCap },
    { title: "Source Code", icon: Code2 },
    { title: "Templates", icon: LayoutTemplate },
    { title: "Ebooks", icon: BookOpen },
    { title: "AI Prompts", icon: MessageSquare },
];

const categoryTypes = ["course", "source-code", "template", "ebook", "ai-prompt"] as const;

const steps: Step[] = [
    {
        number: 1,
        title: "Find your product",
        desc: "Browse digital products by category or search for what you need.",
    },
    {
        number: 2,
        title: "Pay securely",
        desc: "Complete your purchase through the secure checkout.",
    },
    {
        number: 3,
        title: "Get digital access",
        desc: "Receive your purchased product links by email after payment.",
    },
];

// Demo user (login ke baad yehi data set hota hai). Real app me ye Firebase se aayega.

// small helper: fade-up animation jo scroll pe trigger hoga
const fadeUp = {
    hidden: { opacity: 0, y: 24 },
    show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

interface AdminProps {
  admin: IAdmin| null;
}
export default function Home({
  admin,
}: AdminProps) {
    const [searchParams] = useSearchParams();
    const [modalOpen, setModalOpen] = useState<boolean>(() => ["login", "signup", "forgot"].includes(searchParams.get("auth") ?? ""));
    const [authMode, setAuthMode] = useState<"login" | "register" | "forgot" | "otp">(searchParams.get("auth") === "signup" ? "register" : searchParams.get("auth") === "forgot" ? "forgot" : "login");
    const [authName, setAuthName] = useState("");
    const [authEmail, setAuthEmail] = useState("");
    const [authPassword, setAuthPassword] = useState("");
    const [authBusy, setAuthBusy] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const dispatch = useDispatch<AppDispatch>()
    const navigate = useNavigate()
    // logged-in user ka data (null = logged out)
    const { user } = useSelector((state: RootState) => state.user);
    const products = useSelector((state: RootState) => state.publicProducts.products);
    const creators = useSelector((state: RootState) => state.publicPartners.partners);
    const [searchTerm, setSearchTerm] = useState("");
    useEffect(() => {
        const requestedMode = searchParams.get("auth");
        if (requestedMode === "login" || requestedMode === "signup" || requestedMode === "forgot") {
            setAuthMode(requestedMode === "signup" ? "register" : requestedMode);
            setModalOpen(true);
        }
    }, [searchParams]);
    const featuredProducts: Product[] = products
        .filter((product) => product.status === "published")
        .slice(0, 4);

    const handleProductSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const query = searchTerm.trim();
        navigate(query ? `/products?q=${encodeURIComponent(query)}` : "/products");
    };
    const handleStartSelling = () => {
        if (user?.role === "partner") {
            navigate("/seller");
        } else if (user?.role === "buyer") {
            navigate("/seller/onboarding");
        } else if (!user) {
            setAuthMode("register");
            setModalOpen(true);
        }
    };
    const handleGoogleLogin = async () => {

        try {


            const result = await signInWithPopup(
                auth,
                provider
            );



            const token = await result.user.getIdToken();



            const response = await api.post(
                "/api/auth/login",
                {
                    token
                }
            );


            dispatch(setUser(response.data.user));
            setModalOpen(false);
            toast.success("Login Successfully.")


        } catch (error) {

            console.log("Login Error:", error);
            toast.error("Login Error.")

        }

    }

    const handleEmailAuth = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setAuthBusy(true);
        try {
            if (authMode === "forgot") {
                const { data } = await api.post("/api/auth/forgot-password", { email: authEmail });
                toast.success(data.message);
                return;
            }
            if (authMode === "register") {
                const { data } = await api.post("/api/auth/register", { name: authName, email: authEmail, password: authPassword });
                toast.success(data.message);
                setAuthPassword("");
                setAuthMode("otp");
                return;
            }
            if (authMode === "otp") {
                const { data } = await api.post("/api/auth/verify-email", { email: authEmail, otp: authPassword });
                toast.success(data.message);
                setAuthMode("login");
                setAuthPassword("");
                return;
            }
            const { data } = await api.post("/api/auth/login/email", { email: authEmail, password: authPassword });
            dispatch(setUser(data.user));
            setModalOpen(false);
            setAuthPassword("");
            toast.success("Signed in successfully.");
        } catch (error: any) {
            toast.error(error?.response?.data?.message ?? "Authentication failed.");
        } finally {
            setAuthBusy(false);
        }
    };

    return (
        <div className="min-h-screen w-full bg-white text-slate-900">
            {/* ---------------- Hero ---------------- */}
            <section className="bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
                <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 md:grid-cols-2 md:gap-12">
                    {/* Left: text content */}
                    <motion.div
                        initial="hidden"
                        animate="show"
                        variants={fadeUp}
                        className="space-y-6 text-center md:text-left"
                    >
                        <span className="inline-block rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium tracking-wide text-indigo-600">
                            DIGITAL PRODUCT MARKETPLACE
                        </span>
                        <h1 className="text-2xl font-semibold leading-tight text-slate-900 sm:text-3xl md:text-4xl">
                            Digital products to move your next idea forward.
                        </h1>
                        <p className="mx-auto max-w-md text-slate-600 md:mx-0">
                            Find practical courses, templates, source code, ebooks and AI prompts
                            made by independent creators.
                        </p>
                        <form onSubmit={handleProductSearch} className="mx-auto flex max-w-lg gap-2 md:mx-0">
                            <div className="relative min-w-0 flex-1">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={searchTerm}
                                    onChange={(event) => setSearchTerm(event.target.value)}
                                    placeholder="What are you looking for?"
                                    aria-label="Search digital products"
                                    className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                                />
                            </div>
                            <Button type="submit" className="h-11 bg-indigo-600 px-5 hover:bg-indigo-700">
                                Search
                            </Button>
                        </form>
                        <div className="flex flex-wrap justify-center gap-3 pt-2 md:justify-start">
                            <Button
                                variant="outline"
                                className="border-indigo-200 bg-white px-6 text-indigo-700 hover:bg-indigo-50"
                                onClick={() => navigate("/products")}
                            >
                                Explore Products
                            </Button>
                            {user?.role === "admin" ? (
                                <Button onClick={() => navigate("/admin")} className="bg-indigo-600 px-6 hover:bg-indigo-700">Admin dashboard</Button>
                            ) : (
                                <Button onClick={handleStartSelling} className="bg-indigo-600 px-6 hover:bg-indigo-700">
                                    {user?.role === "partner" ? "Open seller dashboard" : "Start selling"}
                                </Button>
                            )}
                        </div>
                    </motion.div>

                    {/* Right: hero image */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.6, delay: 0.15 }}
                        className="rounded-2xl bg-white p-4 shadow-xl shadow-indigo-100 sm:p-6"
                    >
                        <img
                            src={heroImage}
                            alt="Digital products illustration"
                            className="w-full rounded-lg object-cover"
                        />
                    </motion.div>
                </div>
            </section>

            <section className="border-b border-slate-100 bg-white">
                <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-slate-100 px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6">
                    <div className="flex items-center justify-center gap-3 py-5 sm:justify-start sm:pr-6">
                        <ShieldCheck className="h-5 w-5 text-indigo-600" />
                        <span className="text-sm font-medium text-slate-700">Secure checkout</span>
                    </div>
                    <div className="flex items-center justify-center gap-3 py-5 sm:px-6">
                        <Zap className="h-5 w-5 text-indigo-600" />
                        <span className="text-sm font-medium text-slate-700">Digital access after purchase</span>
                    </div>
                    <div className="flex items-center justify-center gap-3 py-5 sm:justify-end sm:pl-6">
                        <Store className="h-5 w-5 text-indigo-600" />
                        <span className="text-sm font-medium text-slate-700">Independent creators</span>
                    </div>
                </div>
            </section>

            {/* ---------------- Popular Categories ---------------- */}
            <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
                <motion.div
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true, amount: 0.4 }}
                    variants={fadeUp}
                    className="mb-10 text-center sm:mb-12"
                >
                    <h2 className="text-lg font-semibold text-slate-900">Popular Categories</h2>
                    <p className="mt-2 text-sm text-slate-500">
                            Browse products by the kind of resource you need.
                    </p>
                </motion.div>

                {/* Compact row of category cards, jaise screenshot me hai */}
                <div className="flex flex-wrap justify-center gap-4">
                    {categories.map((cat, i) => {
                        const Icon = cat.icon;
                        return (
                            <motion.button
                                type="button"
                                key={cat.title}
                                initial="hidden"
                                whileInView="show"
                                viewport={{ once: true, amount: 0.3 }}
                                variants={fadeUp}
                                transition={{ delay: i * 0.06 }}
                                onClick={() => navigate(`/products?category=${categoryTypes[i]}`)}
                                className="flex w-28 flex-col items-center gap-2 rounded-xl border bg-slate-50 px-4 py-5 text-center transition-colors sm:w-32 
                  
                    hover:border-indigo-200 bg-indigo-50
                     border-slate-100"

                            >
                                <Icon
                                    className="h-6 w-6 hover:text-indigo-600 text-slate-700"

                                />
                                <span
                                    className="font-mono text-xs 
                    hover:text-indigo-600 text-slate-700"

                                >
                                    {cat.title}
                                </span>
                            </motion.button>
                        );
                    })}
                </div>
            </section>

            {/* ---------------- Featured Products ---------------- */}
            <section className="bg-slate-50 py-16 sm:py-20">
                <div className="mx-auto max-w-6xl px-4 sm:px-6">
                    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Discover something useful</p>
                            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">Latest products</h2>
                            <p className="mt-2 text-sm text-slate-500">Explore what creators are offering on SelloraAI.</p>
                        </div>
                        <Button variant="outline" onClick={() => navigate("/products")} className="gap-2">
                            View all products <ArrowRight className="h-4 w-4" />
                        </Button>
                    </div>

                    {featuredProducts.length > 0 ? (
                        <div className={featuredProducts.length === 1 ? "flex justify-center" : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"}>
                            {featuredProducts.map((product) => (
                                <MarketplaceProductCard
                                    key={product._id ?? product.slug}
                                    product={product}
                                    creatorName={creators.find((creator) => creator._id === product.partnerId)?.name}
                                    onClick={() => navigate(`/products/${product.slug}`)}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                            <h3 className="font-semibold text-slate-800">New products are on the way</h3>
                            <p className="mt-2 text-sm text-slate-500">Browse the marketplace to see available digital products.</p>
                            <Button className="mt-5 bg-indigo-600 hover:bg-indigo-700" onClick={() => navigate("/products")}>
                                Explore products
                            </Button>
                        </div>
                    )}
                </div>
            </section>

            {/* ---------------- How It Works ---------------- */}
            <section className="bg-indigo-50/60 py-16 sm:py-24">
                <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
                    <motion.div
                        initial="hidden"
                        whileInView="show"
                        viewport={{ once: true, amount: 0.4 }}
                        variants={fadeUp}
                    >
                        <h2 className="text-lg font-semibold text-slate-900">How It Works</h2>
                        <p className="mt-2 text-sm text-slate-500">
                            A seamless experience for both buyers and creators.
                        </p>
                    </motion.div>

                    <div className="mt-14 grid grid-cols-1 gap-10 sm:grid-cols-3 sm:gap-6">
                        {steps.map((step, i) => (
                            <motion.div
                                key={step.number}
                                initial="hidden"
                                whileInView="show"
                                viewport={{ once: true, amount: 0.4 }}
                                variants={fadeUp}
                                transition={{ delay: i * 0.1 }}
                                className="relative flex flex-col items-center"
                            >
                                {/* connector line: circle ke center ko pichle circle ke center se jodti hai */}
                                {i !== 0 && (
                                    <span className="absolute right-1/2 top-5 hidden h-0.5 w-full bg-slate-300 sm:block" />
                                )}

                                <div
                                    className="relative z-10 mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-sm font-semibold text-slate-700 shadow-sm hover:bg-indigo-600 hover:text-white"
                                >
                                    {step.number}
                                </div>
                                <h3 className="font-medium text-slate-900">{step.title}</h3>
                                {/* divider line jo heading ko description se separate karti hai */}
                                <div className="my-3 h-px w-28 bg-slate-200" />
                                <p className="max-w-[220px] text-sm text-slate-500">{step.desc}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ---------------- Seller Callout ---------------- */}
            {user?.role !== "admin" && <section className="px-4 py-16 sm:px-6 sm:py-20">
                <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-3xl bg-indigo-600 px-6 py-10 text-white sm:px-10 md:flex-row md:items-center">
                    <div className="max-w-2xl">
                        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-200">For creators</p>
                        <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Turn your digital work into a product.</h2>
                        <p className="mt-3 text-sm leading-6 text-indigo-100 sm:text-base">
                            Set up your creator profile, publish digital products and manage sales from one dashboard.
                        </p>
                    </div>
                    <Button
                        variant="secondary"
                        className="shrink-0 gap-2"
                        onClick={handleStartSelling}
                    >
                        {user?.role === "partner" ? "Open seller dashboard" : "Start selling"}
                        <ArrowRight className="h-4 w-4" />
                    </Button>
                </div>
            </section>}

            {/* ---------------- Footer (simple, bina links ke) ---------------- */}
            <footer className="bg-slate-950 py-12 text-slate-300">
                <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center sm:px-6">
                    <div className="flex items-center gap-2">
                        <img
                            src={logo}
                            alt="SelloraAI logo"
                            className="h-6 w-6 rounded-sm object-contain"
                        />
                        <span className="text-base font-semibold text-white">SelloraAI</span>
                    </div>

                    <p className="max-w-sm text-sm text-slate-400">
                        A marketplace to discover and sell digital products.
                    </p>

                    <div className="flex text-sm item-center justify-center gap-2 text-slate-400">
                        <Contact size={20} /> Email -
                        {admin?.email}
                       
                    </div>

                    <div className="mt-4 w-full border-t border-slate-800 pt-6 text-xs text-slate-500">
                        © {new Date().getFullYear()} SelloraAI. All rights reserved.
                    </div>
                </div>
            </footer>

            {/* ---------------- Login Modal ---------------- */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader className="items-center text-center">
                        <img
                            src={logo}
                            alt="SelloraAI logo"
                            className="h-10 w-10 rounded-md object-contain"
                        />
                        <DialogTitle className="mt-2 text-lg font-semibold">
                            SelloraAI
                        </DialogTitle>
                    </DialogHeader>

                    {(authMode === "login" || authMode === "register") && <Button
                        variant="outline"
                        className="mt-2 w-full gap-2"
                        onClick={handleGoogleLogin}
                    >
                        <FcGoogle className="h-4 w-4" />
                        Continue with Google
                    </Button>}

                    {(authMode === "login" || authMode === "register") && <div className="relative py-1 text-center text-xs text-slate-400"><span className="bg-white px-2">or continue with email</span></div>}
                    <form className="space-y-3" onSubmit={handleEmailAuth}>
                        {authMode === "register" && <Input value={authName} onChange={(event) => setAuthName(event.target.value)} placeholder="Your name" autoComplete="name" required />}
                        {authMode !== "otp" && <Input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="Email address" autoComplete="email" required />}
                        {authMode === "otp" && <p className="text-center text-sm text-slate-600">Enter the 6-digit code sent to <strong>{authEmail}</strong>.</p>}
                        {authMode === "otp" ? <Input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={authPassword} onChange={(event) => setAuthPassword(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit verification code" autoComplete="one-time-code" required /> : authMode !== "forgot" && <div className="relative"><Input type={showPassword ? "text" : "password"} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="Password (at least 8 characters)" autoComplete={authMode === "register" ? "new-password" : "current-password"} minLength={8} required className="pr-11" /><button type="button" className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>}
                        <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700" disabled={authBusy}>
                            {authBusy ? "Please wait…" : authMode === "register" ? "Create account" : authMode === "otp" ? "Verify email" : authMode === "forgot" ? "Send reset link" : "Sign in with email"}
                        </Button>
                    </form>
                    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-indigo-600">
                        {authMode === "login" && <button type="button" onClick={() => setAuthMode("forgot")}>Forgot password?</button>}
                        {authMode !== "otp" && <button type="button" onClick={() => setAuthMode(authMode === "register" ? "login" : "register")}>
                            {authMode === "register" ? "Already have an account? Sign in" : "Create an account"}
                        </button>
                        }
                        {authMode === "forgot" && <button type="button" onClick={() => setAuthMode("login")}>Back to sign in</button>}
                        {authMode === "otp" && <button type="button" onClick={() => setAuthMode("register")}>Back</button>}
                    </div>

                    <p className="mt-4 text-center text-xs text-slate-400">Verification codes and password reset emails are sent securely.</p>
                </DialogContent>
            </Dialog>
        </div>
    );
}

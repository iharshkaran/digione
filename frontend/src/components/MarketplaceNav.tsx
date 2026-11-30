import { useEffect, useRef, useState } from "react";
import { ChevronDown, CircleUserRound, LogOut, Menu, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { signOut } from "firebase/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CartLink from "@/components/product/CartLink";
import type { AppDispatch, RootState } from "@/redux/store";
import { logoutUser } from "@/redux/userSlice";
import { auth } from "@/utils/firebase";
import api from "@/utils/axios";
import logo from "../assets/logo.png";
import { toast } from "sonner";

const navClass = "inline-flex h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900";
const activeNavClass = "bg-indigo-50 text-indigo-700 hover:bg-indigo-50 hover:text-indigo-700";

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").toUpperCase();
}

export default function MarketplaceNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const desktopAccountRef = useRef<HTMLDetailsElement>(null);
  const mobileAccountRef = useRef<HTMLDetailsElement>(null);
  const { user } = useSelector((state: RootState) => state.user);
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const path = location.pathname;
  const isHome = path === "/";
  const isExplore = path === "/products" || path === "/search" || path.startsWith("/categories/") || path.startsWith("/products/") || path.startsWith("/product/") || path === "/creators" || path.startsWith("/creators/") || path.startsWith("/profile/");
  const isAssistant = path === "/assistant";
  const isCart = path === "/cart";

  useEffect(() => {
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      [desktopAccountRef.current, mobileAccountRef.current].forEach((details) => {
        if (details?.open && target instanceof Node && !details.contains(target)) {
          details.open = false;
        }
      });
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, []);

  useEffect(() => {
    if (desktopAccountRef.current) desktopAccountRef.current.open = false;
    if (mobileAccountRef.current) mobileAccountRef.current.open = false;
  }, [path]);

  const handleLogout = async () => {
    setLogoutBusy(true);
    try {
      const { data } = await api.get("/api/auth/logout");
      if (!data.success) throw new Error("The server could not end this session.");
      await signOut(auth);
      dispatch(logoutUser());
      setMenuOpen(false);
      setLogoutConfirmOpen(false);
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error("Could not sign out. Please try again.");
    } finally {
      setLogoutBusy(false);
    }
  };

  const requestLogoutConfirmation = () => {
    if (desktopAccountRef.current) desktopAccountRef.current.open = false;
    if (mobileAccountRef.current) mobileAccountRef.current.open = false;
    setMenuOpen(false);
    setLogoutConfirmOpen(true);
  };

  const navLink = (to: string, label: string, active: boolean, mobile = false) => (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      onClick={() => setMenuOpen(false)}
      className={`${navClass} ${mobile ? "w-full justify-start" : ""} ${active ? activeNavClass : ""}`}
    >
      {label}
    </Link>
  );

  const cartLink = (mobile = false) => (
    <CartLink
      appearance="nav"
      className={`${mobile ? "w-full justify-start" : ""} ${isCart ? activeNavClass : ""}`}
    />
  );

  const accountMenu = (mobile = false) => user && (
    <details ref={mobile ? mobileAccountRef : desktopAccountRef} className={`group relative ${mobile ? "w-full" : ""}`}>
      <summary className={`${mobile ? "flex h-11 w-full justify-between" : "inline-flex h-10"} cursor-pointer list-none items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 [&::-webkit-details-marker]:hidden`}>
        <span className="flex min-w-0 items-center gap-2">
          <Avatar className="h-7 w-7"><AvatarFallback className="bg-indigo-100 text-xs font-semibold text-indigo-700">{initials(user.name)}</AvatarFallback></Avatar>
          <span className="max-w-32 truncate">{user.name}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
      </summary>
      <div className={`z-[60] rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg ${mobile ? "mt-1 w-full" : "absolute right-0 mt-2 w-60"}`}>
        <div className="border-b border-slate-100 px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
        </div>
        <Link to="/account" onClick={() => setMenuOpen(false)} className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-sm text-slate-700 hover:bg-slate-50">
          <CircleUserRound className="h-4 w-4" /> My account
        </Link>
        {user.role === "partner" && <Link to="/seller" onClick={() => setMenuOpen(false)} className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-sm text-slate-700 hover:bg-slate-50">Seller dashboard</Link>}
        {user.role === "admin" && <Link to="/admin" onClick={() => setMenuOpen(false)} className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-sm text-slate-700 hover:bg-slate-50">Admin panel</Link>}
        <button type="button" onClick={requestLogoutConfirmation} className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-red-600 hover:bg-red-50">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </details>
  );

  return (
    <>
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" aria-label="SelloraAI home">
          <img src={logo} alt="" className="h-7 w-7 rounded object-contain" />
          <span className="text-lg font-semibold tracking-tight text-slate-900">SelloraAI</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {navLink("/", "Home", isHome)}
          {navLink("/products", "Explore Products", isExplore)}
          {navLink("/assistant", "Assistant", isAssistant)}
          {cartLink()}
          {user ? accountMenu() : <Link to="/?auth=login" className="inline-flex h-10 items-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition hover:bg-indigo-700">Sign in</Link>}
        </nav>

        <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen}>
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav aria-label="Mobile navigation" className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3 sm:px-6 md:hidden">
          {navLink("/", "Home", isHome, true)}
          {navLink("/products", "Explore Products", isExplore, true)}
          {navLink("/assistant", "Assistant", isAssistant, true)}
          {cartLink(true)}
          {user ? accountMenu(true) : <Link to="/?auth=login" onClick={() => setMenuOpen(false)} className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">Sign in</Link>}
        </nav>
      )}
    </header>
    <Dialog open={logoutConfirmOpen} onOpenChange={(open) => !logoutBusy && setLogoutConfirmOpen(open)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign out of SelloraAI?</DialogTitle>
          <DialogDescription>You can sign back in any time with your account.</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setLogoutConfirmOpen(false)} disabled={logoutBusy}>Cancel</Button>
          <Button type="button" onClick={() => void handleLogout()} disabled={logoutBusy} className="bg-red-600 text-white hover:bg-red-700">
            {logoutBusy ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}

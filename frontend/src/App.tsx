import { Routes, Route, Navigate } from "react-router-dom";

import { useSelector } from "react-redux";

import Home from "./pages/Home";

import PartnerPage from "./pages/Partnerpage";

import { Toaster } from "@/components/ui/sonner";

import type {RootState } from "./redux/store";


import { useGetCurrentUser } from "./hooks/useGetCurrentUser";
import { useGetPartnerData } from "./hooks/getPartnerData";
import { usePublicPartners, usePublicProducts } from "./hooks/usePublicData";
import PublicProductPage from "./pages/PublicProductPage";
import PublicProfilePage from "./pages/PublicProfilePage";
import ExploreProductsPage from "./pages/ExploreProductsPage";
import MarketplaceAssistantPage from "./pages/MarketplaceAssistantPage";
import AuthActionPage from "./pages/AuthActionPage";
import CreatorsPage from "./pages/CreatorsPage";
import RoutePlaceholder from "./pages/RoutePlaceholder";
import InfoPage from "./pages/InfoPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import CheckoutSuccessPage from "./pages/CheckoutSuccessPage";
import CheckoutCancelledPage from "./pages/CheckoutCancelledPage";
import AccountPage from "./pages/AccountPage";
import AccountProfilePage from "./pages/AccountProfilePage";
import AccountSecurityPage from "./pages/AccountSecurityPage";
import AccountSettingsPage from "./pages/AccountSettingsPage";
import AccountOrdersPage from "./pages/AccountOrdersPage";
import AccountOrderDetailPage from "./pages/AccountOrderDetailPage";
import AccountLibraryPage from "./pages/AccountLibraryPage";
import SellerOnboardingPage from "./pages/SellerOnboardingPage";
import Admin from "./pages/Admin";
import MarketplaceNav from "./components/MarketplaceNav";
import { useEffect, useState } from "react";
import api from "./utils/axios";




export interface ISocialLinks {
  youtube?: string;
  instagram?: string;
  linkedin?: string;
  github?: string;
}

export interface IPartnerProfile {
  slug?: string;
  bio?: string;
  website?: string;
  socialLinks?: ISocialLinks;
}

export interface IPaymentDetails {
  method: "upi" | "bank";
  upiId?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
}

export interface IUser {
  _id?:string;
  firebaseUid?: string;

  name: string;

  email: string;

  role: "buyer" | "partner" | "admin";

  partnerProfile?: IPartnerProfile;

  paymentDetails: IPaymentDetails;

  totalSales: number;

  totalRevenue: number;

  isActive: boolean;

  createdAt: string;

  updatedAt: string;
}


export interface IAdmin {
  name: string;
  email: string;
}

function App() {
useGetCurrentUser()
useGetPartnerData()
usePublicPartners()
usePublicProducts()

  const { user, loading } = useSelector(
    (state: RootState) => state.user
  );
  const [admin, setAdmin] =
  useState<IAdmin | null>(null);


  useEffect(() => {

  const fetchAdmin = async () => {

    try {

      const { data } =
        await api.get(
          "/api/auth/admin"
        );


      if (data.success) {

        setAdmin(data.admin);

      }

    }
    catch (error) {

      console.log(
        "Fetch admin error:",
        error
      );

    }

  };


  fetchAdmin();

}, []);

  
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div
          className="
            h-10
            w-10
            animate-spin
            rounded-full
            border-4
            border-indigo-600
            border-t-transparent
          "
        />
      </div>
    );
  }

  return (
    <>
    <Toaster/>
    <MarketplaceNav />
    <Routes>
      <Route
        path="/"
        element={<Home admin={admin}/>}
      />

      <Route
        path="/products"
        element={<ExploreProductsPage />}
      />
      <Route path="/search" element={<ExploreProductsPage />} />
      <Route path="/assistant" element={<MarketplaceAssistantPage />} />
      <Route path="/categories/:category" element={<ExploreProductsPage />} />

      <Route path="/products/:slug" element={<PublicProductPage />} />
      <Route path="/product/:slug" element={<PublicProductPage />} />
      <Route path="/creators" element={<CreatorsPage />} />
      <Route path="/creators/:slug" element={<PublicProfilePage />} />
      <Route path="/profile/:slug" element={<PublicProfilePage />} />

      <Route path="/verify-email" element={<AuthActionPage mode="verify" />} />
      <Route path="/reset-password" element={<AuthActionPage mode="reset" />} />
      <Route path="/login" element={<Navigate to="/?auth=login" replace />} />
      <Route path="/signup" element={<Navigate to="/?auth=signup" replace />} />
      <Route path="/forgot-password" element={<Navigate to="/?auth=forgot" replace />} />

      <Route path="/seller/onboarding" element={user && user.role !== "admin" ? <SellerOnboardingPage /> : user?.role === "admin" ? <Navigate to="/admin" replace /> : <Navigate to="/login" replace />} />

      <Route
        path="/seller/*"
        element={
          user?.role === "partner" ? (
            <PartnerPage admin={admin}/>
          ) : user?.role === "admin" ? (
            <Navigate to="/admin" replace />
          ) : (
            <Navigate to="/seller/onboarding" replace />
          )
        }
      />
      <Route path="/partner" element={<Navigate to="/seller" replace />} />

      <Route path="/account" element={user ? <AccountPage /> : <Navigate to="/login" replace />} />
      <Route path="/account/profile" element={user ? <AccountProfilePage /> : <Navigate to="/login" replace />} />
      <Route path="/account/security" element={user ? <AccountSecurityPage /> : <Navigate to="/login" replace />} />
      <Route path="/account/settings" element={user ? <AccountSettingsPage /> : <Navigate to="/login" replace />} />
      <Route path="/account/orders" element={user ? <AccountOrdersPage /> : <Navigate to="/login" replace />} />
      <Route path="/account/orders/:orderId" element={user ? <AccountOrderDetailPage /> : <Navigate to="/login" replace />} />
      <Route path="/account/library" element={user ? <AccountLibraryPage /> : <Navigate to="/login" replace />} />

      <Route path="/cart" element={<CartPage />} />

      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/checkout/:slug" element={<CheckoutPage />} />
      <Route path="/checkout/success" element={<CheckoutSuccessPage />} />
      <Route path="/checkout/cancelled" element={<CheckoutCancelledPage />} />

      <Route path="/about" element={<InfoPage page="about" />} />
      <Route path="/contact" element={<InfoPage page="contact" />} />
      <Route path="/help" element={<InfoPage page="help" />} />
      <Route path="/support" element={<Navigate to="/help" replace />} />
      <Route path="/terms" element={<InfoPage page="terms" />} />
      <Route path="/privacy" element={<InfoPage page="privacy" />} />
      <Route path="/refund-policy" element={<InfoPage page="refund-policy" />} />

      <Route
        path="/admin/*"
        element={
          user?.role === "admin" ? (
            <Admin admin={admin}/>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      <Route path="*" element={<RoutePlaceholder title="Page not found" description="This page may have moved or does not exist." />} />

    </Routes>
    </>
  );
}

export default App;

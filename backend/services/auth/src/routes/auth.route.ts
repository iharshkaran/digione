import express from "express";
import { becomeSeller, getAdmin, getAllPublicPartners, getPartnerProfile, login, logout, resetPartnerRevenue, togglePartnerStatus, updatePartnerProfile, updatePartnerSale } from "../controllers/auth.controller.js";
import { deactivateOwnAccount, deleteOwnAccount, loginWithEmail, registerWithEmail, requestPasswordReset, resetPassword, verifyEmail } from "../controllers/emailAuth.controller.js";
import { getOwnProfile, updateOwnProfile } from "../controllers/profile.controller.js";





const authRouter = express.Router();

authRouter.get("/me", getOwnProfile);
authRouter.patch("/me", updateOwnProfile);

authRouter.post("/login",login);
authRouter.post("/register", registerWithEmail);
authRouter.post("/login/email", loginWithEmail);
authRouter.post("/verify-email", verifyEmail);
authRouter.post("/forgot-password", requestPasswordReset);
authRouter.post("/reset-password", resetPassword);
authRouter.post("/account/deactivate", deactivateOwnAccount);
authRouter.delete("/account", deleteOwnAccount);

authRouter.get("/logout",logout)

authRouter.get("/get-partner",getPartnerProfile)
authRouter.post("/become-seller", becomeSeller)

authRouter.patch("/update-partner",updatePartnerProfile)

authRouter.get("/public/all",getAllPublicPartners)

authRouter.patch("/update-sale",updatePartnerSale);

authRouter.get("/admin",getAdmin);

authRouter.patch(
    "/partner/:partnerId/toggle-status",
    togglePartnerStatus
);
authRouter.patch(
  "/partner/:partnerId/reset-revenue",
  resetPartnerRevenue
);

export default authRouter;

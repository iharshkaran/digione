import express from "express";

import {
    createProduct,
    getAllProducts,
    getProduct,
    updateProduct,
    deleteProduct,
    getAllPublicProducts,
    updateProductSale,
    downloadProduct,
    uploadProductImage,
    uploadProductFile,
    viewProductFile,
    getProductReviews,
    getReviewEligibility,
    submitProductReview,
   
} from "../controllers/product.controller.js";
import {
    addWishlistItem,
    deleteSellerProduct,
    downloadOwnedProduct,
    getCategories,
    getLibrary,
    getMarketplaceProduct,
    getMarketplaceProducts,
    getMarketplaceStats,
    getAdminOverview,
    getProductReviews as getMarketplaceReviews,
    getPublicSeller,
    getSellerOrders,
    getSellerProduct,
    getSellerProducts,
    getSellerReviews,
    getSellerStats,
    getWishlist,
    removeWishlistItem,
    saveSellerProduct,
    submitProductReview as submitMarketplaceReview,
    streamOwnedProduct,
    updateSellerPricing,
    updateSellerProduct,
} from "../controllers/marketplace.controller.js";




const productRouter = express.Router();

productRouter.get("/marketplace/categories", getCategories);
productRouter.get("/marketplace/stats", getMarketplaceStats);
productRouter.get("/marketplace/admin/overview", getAdminOverview);
productRouter.get("/marketplace/products", getMarketplaceProducts);
productRouter.get("/marketplace/products/:slug", getMarketplaceProduct);
productRouter.get("/marketplace/products/:id/reviews", getMarketplaceReviews);
productRouter.post("/marketplace/products/:id/reviews", submitMarketplaceReview);
productRouter.get("/marketplace/sellers/:id", getPublicSeller);
productRouter.get("/marketplace/wishlist", getWishlist);
productRouter.put("/marketplace/wishlist/:productId", addWishlistItem);
productRouter.delete("/marketplace/wishlist/:productId", removeWishlistItem);
productRouter.get("/marketplace/library", getLibrary);
productRouter.post("/marketplace/downloads/:productId", downloadOwnedProduct);
productRouter.get("/marketplace/downloads/:productId/file", streamOwnedProduct);
productRouter.get("/marketplace/seller/products", getSellerProducts);
productRouter.post("/marketplace/seller/products", saveSellerProduct);
productRouter.get("/marketplace/seller/products/:id", getSellerProduct);
productRouter.patch("/marketplace/seller/products/:id", updateSellerProduct);
productRouter.patch("/marketplace/seller/products/:id/pricing", updateSellerPricing);
productRouter.delete("/marketplace/seller/products/:id", deleteSellerProduct);
productRouter.get("/marketplace/seller/stats", getSellerStats);
productRouter.get("/marketplace/seller/orders", getSellerOrders);
productRouter.get("/marketplace/seller/reviews", getSellerReviews);
productRouter.post("/marketplace/uploads/image", express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "3mb" }), uploadProductImage);
productRouter.post("/marketplace/uploads/file", express.raw({ type: () => true, limit: "25mb" }), uploadProductFile);

productRouter.get("/:id/reviews", getProductReviews);
productRouter.get("/:id/reviews/eligibility", getReviewEligibility);
productRouter.post("/:id/reviews", submitProductReview);

productRouter.post("/upload-image", express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "3mb" }), uploadProductImage);
productRouter.post("/upload-file", express.raw({ type: () => true, limit: "25mb" }), uploadProductFile);
productRouter.get("/view-file", viewProductFile);


// ===============================
// CREATE PRODUCT
// ===============================

productRouter.post(
    "/create",
    createProduct
);



// ===============================
// GET ALL PRODUCTS (Partner)
// ===============================

productRouter.get(
    "/all",
    getAllProducts
);



// ===============================
// GET SINGLE PRODUCT
// ===============================

productRouter.get(
    "/:id/getproduct",
    getProduct
);



// ===============================
// UPDATE PRODUCT
// ===============================

productRouter.patch(
    "/:id/update",
    updateProduct
);



// ===============================
// DELETE PRODUCT
// ===============================

productRouter.delete(
    "/:id/delete",
    deleteProduct
);

productRouter.get(
    "/public/all",
    getAllPublicProducts
)

// INTERNAL API

productRouter.patch(
    "/update-sale",
    updateProductSale
);

productRouter.post("/download", downloadProduct)


export default productRouter;

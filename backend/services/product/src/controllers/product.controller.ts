import { Request, Response } from "express";
import mongoose from "mongoose";
import Product from "../models/product.model.js";
import ProductReview from "../models/productReview.model.js";
import ReviewPurchase from "../models/reviewPurchase.model.js";
import redis from "../../../../shared/redis/redis.js";

export const getProductReviews = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        if (typeof id !== "string" || !mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, message: "Invalid product" });

        const product = await Product.findOne({ _id: id, status: "published" }).select("_id").lean();
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        const [summaryRows, reviews] = await Promise.all([
            ProductReview.aggregate([
                { $match: { productId: new mongoose.Types.ObjectId(id) } },
                { $group: { _id: null, reviewCount: { $sum: 1 }, averageRating: { $avg: "$rating" } } },
            ]),
            ProductReview.find({ productId: id })
                .sort({ createdAt: -1 })
                .limit(50)
                .select("reviewerName rating comment verifiedPurchase demoOnly createdAt updatedAt")
                .lean(),
        ]);

        const summary = summaryRows[0] ?? { reviewCount: 0, averageRating: 0 };
        return res.status(200).json({
            success: true,
            reviews,
            summary: { reviewCount: summary.reviewCount, averageRating: Number(summary.averageRating.toFixed(1)), demoReviewCount: reviews.filter((review: any) => review.demoOnly).length },
        });
    } catch (error) {
        console.error("Get product reviews error:", error);
        return res.status(500).json({ success: false, message: "Could not load reviews" });
    }
};

export const getReviewEligibility = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const reviewerId = String(req.headers["x-user-id"] ?? "");
        const email = String(req.headers["x-user-email"] ?? "").trim().toLowerCase();
        if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(reviewerId) || !email) {
            return res.status(401).json({ success: false, message: "Sign in to check review eligibility" });
        }

        const [purchase, review] = await Promise.all([
            ReviewPurchase.exists({ productId: id, customerEmail: email, paymentStatus: "success" }),
            ProductReview.findOne({ productId: id, reviewerId }).select("rating comment verifiedPurchase").lean(),
        ]);

        return res.status(200).json({ success: true, canReview: true, verifiedPurchase: Boolean(purchase), review });
    } catch (error) {
        console.error("Check review eligibility error:", error);
        return res.status(500).json({ success: false, message: "Could not check review eligibility" });
    }
};

export const submitProductReview = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const reviewerId = String(req.headers["x-user-id"] ?? "");
        const email = String(req.headers["x-user-email"] ?? "").trim().toLowerCase();
        const reviewerName = String(req.headers["x-user-name"] ?? "").trim() || email.split("@")[0];
        const rating = Number(req.body?.rating);
        const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";

        if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(reviewerId) || !email) {
            return res.status(401).json({ success: false, message: "Sign in before writing a review" });
        }
        if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comment || comment.length > 1000) {
            return res.status(400).json({ success: false, message: "Choose 1–5 stars and write a review of up to 1,000 characters." });
        }

        const product = await Product.findOne({ _id: id, status: "published" }).select("_id").lean();
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        const purchase = await ReviewPurchase.exists({ productId: id, customerEmail: email, paymentStatus: "success" });

        const review = await ProductReview.findOneAndUpdate(
            { productId: id, reviewerId },
            { $set: { reviewerName, rating, comment, verifiedPurchase: Boolean(purchase), demoOnly: false } },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        ).select("reviewerName rating comment verifiedPurchase createdAt updatedAt").lean();

        await redis.del("public:products");

        return res.status(200).json({ success: true, review, message: "Your review has been saved." });
    } catch (error: any) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "A review already exists. Refresh the page and try again." });
        console.error("Submit product review error:", error);
        return res.status(500).json({ success: false, message: "Could not save your review" });
    }
};

export const uploadProductImage = async (req: Request, res: Response) => {
    const userId = req.headers["x-user-id"] as string;
    const userRole = req.headers["x-user-role"] as string;
    const mime = req.headers["content-type"];
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });
    if (userRole !== "partner") return res.status(403).json({ success: false, message: "Open a seller studio to upload product files." });
    if (!Buffer.isBuffer(req.body) || !allowedTypes.has(mime ?? "")) return res.status(400).json({ success: false, message: "Upload a PNG, JPEG, or WebP image." });
    const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
    if (!privateKey) return res.status(503).json({ success: false, message: "ImageKit is not configured." });
    try {
        const form = new FormData();
        form.append("file", new Blob([new Uint8Array(req.body)], { type: mime }), "product-thumbnail");
        form.append("fileName", `product-${Date.now()}`);
        form.append("folder", "/digione/products");
        form.append("useUniqueFileName", "true");
        const upload = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
            method: "POST",
            headers: { authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}` },
            body: form,
        });
        const data = await upload.json() as { url?: string; message?: string };
        if (!upload.ok || !data.url) return res.status(502).json({ success: false, message: data.message ?? "ImageKit upload failed." });
        return res.status(201).json({ success: true, imageUrl: data.url });
    } catch (error) {
        console.error("Product image upload failed:", error);
        return res.status(500).json({ success: false, message: "Image upload failed." });
    }
};

export const uploadProductFile = async (req: Request, res: Response) => {
    const userId = req.headers["x-user-id"] as string;
    const userRole = req.headers["x-user-role"] as string;
    const filenameHeader = req.headers["x-file-name"];
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });
    if (userRole !== "partner") return res.status(403).json({ success: false, message: "Open a seller studio to upload product files." });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ success: false, message: "Choose a file to upload." });

    let originalName = "";
    try {
        originalName = decodeURIComponent(String(filenameHeader ?? ""));
    } catch {
        return res.status(400).json({ success: false, message: "Invalid file name." });
    }
    const safeName = originalName.split(/[\\/]/).pop()?.replace(/[^a-zA-Z0-9._ -]/g, "_").trim();
    const extension = safeName?.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase();
    const allowedExtensions = new Set(["pdf", "zip", "7z", "rar", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv", "json", "html", "css", "js", "ts", "png", "jpg", "jpeg", "webp", "mp3", "wav"]);
    if (!safeName || !extension || !allowedExtensions.has(extension)) {
        return res.status(400).json({ success: false, message: "Upload a PDF, ZIP, office document, image, audio file, or supported text/code file." });
    }

    const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
    if (!privateKey) return res.status(503).json({ success: false, message: "File uploads are not configured." });
    try {
        const form = new FormData();
        form.append("file", new Blob([new Uint8Array(req.body)], { type: String(req.headers["content-type"] ?? "application/octet-stream") }), safeName);
        form.append("fileName", safeName);
        form.append("folder", "/digione/product-files");
        form.append("useUniqueFileName", "true");
        const upload = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
            method: "POST",
            headers: { authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}` },
            body: form,
        });
        const data = await upload.json() as { url?: string; message?: string };
        if (!upload.ok || !data.url) return res.status(502).json({ success: false, message: data.message ?? "File upload failed." });
        return res.status(201).json({ success: true, fileUrl: data.url, fileName: safeName });
    } catch (error) {
        console.error("Product file upload failed:", error);
        return res.status(500).json({ success: false, message: "File upload failed." });
    }
};
// ===============================
// CREATE PRODUCT
// ===============================

export const createProduct = async (
    req: Request,
    res: Response
) => {

    try {

        const userId =
            req.headers["x-user-id"] as string;


        if (!userId) {

            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });

        }


        const {
            title,
            slug,
            description,
            type,
            price,
            links,
            thumbnailUrl,
            demoUrl,
            previewImages,
            sampleDownloadUrl,
            includedFiles,
            fileFormats,
            features,
            compatibility,
            setupInstructions,
            faqs,
            supportEmail,
            updatesPolicy,
            refundPolicy,
            status
        } = req.body;


        // -----------------------------
        // Validate slug
        // -----------------------------

        if (!slug || !slug.trim()) {

            return res.status(400).json({
                success: false,
                message: "Product slug is required"
            });

        }


        const cleanSlug =
            slug.trim().toLowerCase();


        // -----------------------------
        // Check slug already exists
        // -----------------------------

        const existingProduct =
            await Product.findOne({
                slug: cleanSlug
            });


        if (existingProduct) {

            return res.status(409).json({
                success: false,
                field: "slug",
                message:
                    "This product slug is already taken. Please choose another slug."
            });

        }


        // -----------------------------
        // Create Product
        // -----------------------------

        const product = await Product.create({

            partnerId: userId,

            title: title?.trim(),

            slug: cleanSlug,

            description: description?.trim(),

            type,

            price,

            links,
            thumbnailUrl,
            demoUrl,
            previewImages,
            sampleDownloadUrl,
            includedFiles,
            fileFormats,
            features,
            compatibility,
            setupInstructions,
            faqs,
            supportEmail,
            updatesPolicy,
            refundPolicy,

            status: status || "draft"

        });


        // -----------------------------
        // Clear Partner Product Cache
        // -----------------------------

        await redis.del(
            `products:${userId}`
        );

        if (product.status === "published") {
    await redis.del("public:products");
}


        return res.status(201).json({

            success: true,

            message:
                "Product created successfully",

            product

        });


    } catch (error: any) {


        console.log(
            "Create product error:",
            error
        );


        // -----------------------------
        // MongoDB Duplicate Key Error
        // -----------------------------

        if (error?.code === 11000) {

            return res.status(409).json({

                success: false,

                field: "slug",

                message:
                    "This product slug is already taken. Please choose another slug."

            });

        }


        const message =
            error instanceof Error
                ? error.message
                : "Create product failed";


        return res.status(500).json({

            success: false,

            message

        });

    }

};




// ===============================
// GET ALL PRODUCTS
// ===============================

export const getAllProducts = async (
    req: Request,
    res: Response
) => {

    try {

        const userId = req.headers["x-user-id"] as string;


        if (!userId) {

            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });

        }


        // 1. Check Redis Cache

        const cacheKey = `products:${userId}`;


        const cachedProducts = await redis.get(cacheKey);



        if (cachedProducts) {

            return res.status(200).json({

                success: true,

                source: "redis",

                products: JSON.parse(cachedProducts)

            });

        }



        // 2. MongoDB

        const products = await Product.find({

            partnerId: userId

        })
            .sort({
                createdAt: -1
            });



        // 3. Save Redis

        await redis.set(

            cacheKey,

            JSON.stringify(products),

            "EX",

            60 * 10

        );



        return res.status(200).json({

            success: true,

            source: "mongodb",

            products

        });



    } catch (error) {


        return res.status(500).json({

            success: false,

            message:
                error instanceof Error
                    ? error.message
                    : "Failed"

        });

    }

};




// ===============================
// GET SINGLE PRODUCT
// ===============================

export const getProduct = async (
    req: Request,
    res: Response
) => {

    try {


        const product =
            await Product.findById(
                req.params.id
            );


        if (!product) {

            return res.status(404).json({

                success: false,

                message: "Product not found"

            });

        }



        return res.json({

            success: true,

            product

        });


    } catch (error) {

        return res.status(500).json({

            success: false,

            message: "Failed to fetch product"

        });

    }

};




// ===============================
// UPDATE PRODUCT
// ===============================

export const updateProduct = async (
    req: Request,
    res: Response
) => {

    try {


        const userId = req.headers["x-user-id"] as string;


        const product =
            await Product.findOne({

                _id: req.params.id,

                partnerId: userId

            });



        if (!product) {

            return res.status(404).json({

                success: false,

                message: "Product not found"

            });

        }



        const {

            title,

            description,

            type,

            price,

            status,

            links,
            thumbnailUrl,
            demoUrl,
            previewImages,
            sampleDownloadUrl,
            includedFiles,
            fileFormats,
            features,
            compatibility,
            setupInstructions,
            faqs,
            supportEmail,
            updatesPolicy,
            refundPolicy

        } = req.body;



        product.title =
            title ?? product.title;


        product.description =
            description ?? product.description;


        product.type =
            type ?? product.type;


        product.price =
            price ?? product.price;


        product.links =
            links ?? product.links;

        product.thumbnailUrl = thumbnailUrl ?? product.thumbnailUrl;
        product.demoUrl = demoUrl ?? product.demoUrl;
        product.previewImages = previewImages ?? product.previewImages;
        product.sampleDownloadUrl = sampleDownloadUrl ?? product.sampleDownloadUrl;
        product.includedFiles = includedFiles ?? product.includedFiles;
        product.fileFormats = fileFormats ?? product.fileFormats;
        product.features = features ?? product.features;
        product.compatibility = compatibility ?? product.compatibility;
        product.setupInstructions = setupInstructions ?? product.setupInstructions;
        product.faqs = faqs ?? product.faqs;
        product.supportEmail = supportEmail ?? product.supportEmail;
        product.updatesPolicy = updatesPolicy ?? product.updatesPolicy;
        product.refundPolicy = refundPolicy ?? product.refundPolicy;

        product.status =
            status ?? product.status



        await product.save();

        await redis.del(
            `products:${userId}`
        );

        await redis.del("public:products");




        return res.json({

            success: true,

            message: "Product updated",

            product

        });



    } catch (error) {

        return res.status(500).json({

            success: false,

            message: "Update failed"

        });

    }

};




// ===============================
// DELETE PRODUCT
// ===============================

export const deleteProduct = async (
    req: Request,
    res: Response
) => {

    try {


        const userId = req.headers["x-user-id"] as string;



        const product =
            await Product.findOneAndDelete({

                _id: req.params.id,

                partnerId: userId

            });

        await redis.del(
            `products:${userId}`
        );

        await redis.del("public:products");


        if (!product) {

            return res.status(404).json({

                success: false,

                message: "Product not found"

            });

        }



        return res.json({

            success: true,

            message: "Product deleted"

        });



    } catch (error) {


        return res.status(500).json({

            success: false,

            message: "Delete failed"

        });

    }

};

// ==========================================
// GET ALL PUBLIC PRODUCTS
// ==========================================

export const getAllPublicProducts = async (
    req: Request,
    res: Response
) => {

    try {

        // ==========================================
        // 1. CHECK REDIS CACHE
        // ==========================================

        const cachedProducts =
            await redis.get(
                "public:products"
            );


        if (cachedProducts) {

            const products =
                JSON.parse(
                    cachedProducts
                );

            if (products.every((product: any) =>
                typeof product.averageRating === "number" &&
                typeof product.reviewCount === "number" &&
                typeof product.demoReviewCount === "number" &&
                Array.isArray(product.previewImages) &&
                typeof product.demoUrl === "string" &&
                typeof product.sampleDownloadUrl === "string" &&
                typeof product.includedFiles === "string" &&
                typeof product.fileFormats === "string" &&
                typeof product.features === "string" &&
                typeof product.compatibility === "string" &&
                typeof product.setupInstructions === "string" &&
                Array.isArray(product.faqs) &&
                typeof product.supportEmail === "string" &&
                typeof product.updatesPolicy === "string" &&
                typeof product.refundPolicy === "string"
            )) {
                return res.status(200).json({

                    success: true,

                    products,

                    source: "cache"

                });
            }

            await redis.del("public:products");

        }


        // ==========================================
        // 2. GET FROM MONGODB
        // ==========================================

        const [products, reviewSummaries] = await Promise.all([
            Product.find({

                status: "published"

            })
            .sort({
                createdAt: -1
            })
            .lean(),
            ProductReview.aggregate([
                { $group: {
                    _id: "$productId",
                    reviewCount: { $sum: 1 },
                    averageRating: { $avg: "$rating" },
                    demoReviewCount: { $sum: { $cond: ["$demoOnly", 1, 0] } }
                } }
            ])
        ]);

        const summaryByProduct = new Map(
            reviewSummaries.map((summary) => [String(summary._id), {
                averageRating: Number(summary.averageRating.toFixed(1)),
                reviewCount: summary.reviewCount,
                demoReviewCount: summary.demoReviewCount ?? 0
            }])
        );
        const productsWithRatings = products.map((product) => ({
            ...product,
            previewImages: product.previewImages ?? [],
            demoUrl: product.demoUrl ?? "",
            sampleDownloadUrl: product.sampleDownloadUrl ?? "",
            includedFiles: product.includedFiles ?? "",
            fileFormats: product.fileFormats ?? "",
            features: product.features ?? "",
            compatibility: product.compatibility ?? "",
            setupInstructions: product.setupInstructions ?? "",
            faqs: product.faqs ?? [],
            supportEmail: product.supportEmail ?? "",
            updatesPolicy: product.updatesPolicy ?? "",
            refundPolicy: product.refundPolicy ?? "",
            ...(summaryByProduct.get(String(product._id)) ?? { averageRating: 0, reviewCount: 0, demoReviewCount: 0 })
        }));


        // ==========================================
        // 3. SAVE TO REDIS
        // ==========================================

        await redis.set(

            "public:products",

            JSON.stringify(productsWithRatings),

            "EX",

            60 * 10

        );


        // ==========================================
        // 4. RESPONSE
        // ==========================================

        return res.status(200).json({

            success: true,

                products: productsWithRatings,

            source: "database"

        });


    } catch (error) {

        console.error(
            "Get public products error:",
            error
        );


        return res.status(500).json({

            success: false,

            message:
                "Failed to fetch products"

        });

    }

};


// ==========================================
// UPDATE PRODUCT SALE (INTERNAL)
// ==========================================

export const updateProductSale = async (
    req: Request,
    res: Response
) => {

    try {

        const {
            productId,
            amount
        } = req.body;



        if(
            !productId ||
            !amount
        ){

            return res.status(400).json({
                success:false,
                message:"Product id and amount required"
            });

        }



        const product =
            await Product.findById(productId);



        if(!product){

            return res.status(404).json({
                success:false,
                message:"Product not found"
            });

        }



        // Partner earning 95%

        const partnerRevenue =
            amount * 0.95;



        product.totalSales += 1;


        product.totalRevenue += partnerRevenue;



        await product.save();



        // clear partner products cache

        await redis.del(
            `products:${product.partnerId}`
        );


        // clear public products cache

        await redis.del(
            "public:products"
        );



        return res.status(200).json({

            success:true,

            message:
            "Product sale updated",

            product

        });



    }
    catch(error){

        console.log(
            "Update sale error",
            error
        );


        return res.status(500).json({

            success:false,

            message:
            "Failed to update product sale"

        });

    }

};





export const downloadProduct = async (
  req: Request,
  res: Response
) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({
        message: "File URL is required",
      });
    }

    const response = await fetch(url);

    if (!response.ok) {
      return res.status(response.status).json({
        message: "Unable to fetch file",
      });
    }

    const contentType =
      response.headers.get("content-type") ||
      "application/octet-stream";

    const contentLength = response.headers.get("content-length");

    res.setHeader("Content-Type", contentType);

    if (contentLength) {
      res.setHeader("Content-Length", contentLength);
    }

    res.setHeader(
      "Content-Disposition",
      'attachment; filename="product"'
    );

    if (!response.body) {
      return res.status(500).json({
        message: "File stream unavailable",
      });
    }

    // Node.js fetch Web Stream → Node.js response
    for await (const chunk of response.body as any) {
      res.write(chunk);
    }

    res.end();
  } catch (error) {
    console.error("Download product error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        message: "Download failed",
      });
    }

    res.end();
  }
};

export const viewProductFile = async (req: Request, res: Response) => {
  const userId = req.headers["x-user-id"];
  if (!userId) return res.status(401).json({ success: false, message: "Sign in to view this file." });

  try {
    const fileUrl = new URL(String(req.query.url ?? ""));
    const trustedImageKitHost = fileUrl.hostname === "imagekit.io" || fileUrl.hostname.endsWith(".imagekit.io");
    if (fileUrl.protocol !== "https:" || !trustedImageKitHost) {
      return res.status(400).json({ success: false, message: "Only files stored on ImageKit can be previewed here." });
    }

    fileUrl.searchParams.delete("ik-attachment");
    fileUrl.searchParams.delete("ik-attachment-filename");
    const fileResponse = await fetch(fileUrl);
    if (!fileResponse.ok || !fileResponse.body) {
      return res.status(502).json({ success: false, message: "The PDF could not be loaded from storage." });
    }

    const contentLength = Number(fileResponse.headers.get("content-length") ?? 0);
    if (contentLength > 30 * 1024 * 1024) {
      return res.status(413).json({ success: false, message: "This PDF is too large to preview (30 MB maximum)." });
    }
    const fileBuffer = Buffer.from(await fileResponse.arrayBuffer());
    if (fileBuffer.length > 30 * 1024 * 1024) {
      return res.status(413).json({ success: false, message: "This PDF is too large to preview (30 MB maximum)." });
    }
    if (fileBuffer.length < 5 || fileBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return res.status(415).json({ success: false, message: "This uploaded file is not a PDF, so it cannot be shown in the browser." });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Length", fileBuffer.length);
    return res.end(fileBuffer);
  } catch (error) {
    console.error("Product PDF preview failed:", error);
    if (!res.headersSent) return res.status(400).json({ success: false, message: "Invalid PDF preview URL." });
    return res.end();
  }
};

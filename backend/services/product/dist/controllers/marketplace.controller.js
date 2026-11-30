import mongoose from "mongoose";
import Product from "../models/product.model.js";
import ProductReview from "../models/productReview.model.js";
import Category from "../models/category.model.js";
import WishlistItem from "../models/wishlist.model.js";
import redis from "../../../../shared/redis/redis.js";
const productsCacheKey = "marketplace:products:v1";
const objectId = (value) => new mongoose.Types.ObjectId(value);
const validId = (value) => typeof value === "string" && mongoose.isValidObjectId(value);
const userIdOf = (req) => String(req.headers["x-user-id"] ?? "");
const emailOf = (req) => String(req.headers["x-user-email"] ?? "").trim().toLowerCase();
const isSeller = (req) => String(req.headers["x-user-role"] ?? "") === "partner";
const slugify = (value) => value.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 60) || "product";
const normalizeList = (value) => Array.isArray(value) ? [...new Set(value.map((item) => String(item).trim()).filter(Boolean))] : typeof value === "string" ? [...new Set(value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean))] : [];
function legacyCategory(product) {
    if (product.categorySlug || product.category)
        return String(product.categorySlug || product.category);
    const map = {
        "ui-kit": "ui-kits", "source-code": "code-templates", template: "code-templates",
        ebook: "ebooks", course: "ebooks", "ai-prompt": "code-templates", software: "code-templates", other: "ui-kits",
    };
    return map[product.type] ?? "ui-kits";
}
function cents(product) {
    if (Number.isFinite(product.priceCents))
        return Math.max(0, Math.round(product.priceCents));
    return Math.max(0, Math.round(Number(product.price ?? 0) * 100));
}
function priceOf(product) {
    const listCents = cents(product);
    const stillOnSale = Number(product.discountPercent) > 0 && (!product.discountEndsAt || new Date(product.discountEndsAt).getTime() > Date.now());
    const discountPercent = stillOnSale ? Math.min(90, Math.max(0, Number(product.discountPercent))) : 0;
    const finalCents = Math.round(listCents * (1 - discountPercent / 100));
    return {
        listCents,
        finalCents,
        discountPercent,
        discountEndsAt: discountPercent && product.discountEndsAt ? new Date(product.discountEndsAt).toISOString() : null,
        isFree: finalCents === 0,
    };
}
async function serializeProducts(rows, viewerId = "") {
    if (!rows.length)
        return [];
    const productIds = rows.map((product) => product._id);
    const sellerIds = [...new Map(rows.map((product) => [String(product.partnerId), product.partnerId])).values()];
    const categorySlugs = [...new Set(rows.map(legacyCategory))];
    const [categories, sellers, reviewSummaries, wishlist] = await Promise.all([
        Category.find({ slug: { $in: categorySlugs }, isActive: true }).lean(),
        mongoose.connection.collection("users").find({ _id: { $in: sellerIds } }, { projection: { name: 1, avatarUrl: 1, partnerProfile: 1 } }).toArray(),
        ProductReview.aggregate([
            { $match: { productId: { $in: productIds } } },
            { $group: { _id: "$productId", count: { $sum: 1 }, average: { $avg: "$rating" } } },
        ]),
        validId(viewerId) ? WishlistItem.find({ userId: viewerId, productId: { $in: productIds } }).distinct("productId") : Promise.resolve([]),
    ]);
    const categoryMap = new Map(categories.map((item) => [item.slug, item]));
    const sellerMap = new Map(sellers.map((item) => [String(item._id), item]));
    const ratingMap = new Map(reviewSummaries.map((item) => [String(item._id), item]));
    const wishlisted = new Set(wishlist.map(String));
    return rows.map((product) => {
        const seller = sellerMap.get(String(product.partnerId));
        const category = categoryMap.get(legacyCategory(product));
        const rating = ratingMap.get(String(product._id));
        const reviewCount = rating?.count ?? 0;
        const avgRating = reviewCount ? Math.round(rating.average * 100) / 100 : 0;
        const base = {
            id: String(product._id),
            slug: product.slug,
            title: product.title,
            tagline: product.tagline ?? "",
            tags: normalizeList(product.tags),
            price: priceOf(product),
            thumbnailUrl: product.thumbnailUrl || null,
            rating: avgRating,
            ratingCount: reviewCount,
            salesCount: Number(product.totalSales ?? 0),
            status: product.status,
            category: category ? { slug: category.slug, name: category.name, icon: category.icon } : { slug: legacyCategory(product), name: "Digital goods" },
            seller: { id: String(product.partnerId), name: seller?.partnerProfile?.storeName || seller?.name || "Digione creator", avatarUrl: seller?.avatarUrl || null },
            createdAt: product.createdAt,
            updatedAt: product.updatedAt,
            wishlisted: wishlisted.has(String(product._id)),
        };
        return { ...base, _source: product };
    });
}
function toProductCard(record) {
    const { _source: _ignored, ...product } = record;
    return product;
}
async function isOwned(productId, userId, email) {
    if (!validId(productId))
        return false;
    const query = { productId: objectId(productId), paymentStatus: "success" };
    const ownerConditions = [];
    if (validId(userId))
        ownerConditions.push({ buyerId: objectId(userId) });
    if (email)
        ownerConditions.push({ customerEmail: email });
    if (!ownerConditions.length)
        return false;
    query.$or = ownerConditions;
    return Boolean(await mongoose.connection.collection("orders").findOne(query, { projection: { _id: 1 } }));
}
export async function getMarketplaceProducts(req, res) {
    try {
        const userId = userIdOf(req);
        const q = String(req.query.q ?? "").trim().toLowerCase();
        const category = String(req.query.category ?? "").trim().toLowerCase();
        const tag = String(req.query.tag ?? "").trim().toLowerCase();
        const sellerId = String(req.query.seller ?? "").trim();
        const sort = String(req.query.sort ?? "popular");
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));
        const all = await Product.find({ status: "published" }).sort({ createdAt: -1 }).lean();
        const serialized = await serializeProducts(all, userId);
        let matched = serialized.filter((entry) => {
            const product = entry._source;
            const currentPrice = entry.price.finalCents;
            if (category && entry.category.slug !== category)
                return false;
            if (tag && !entry.tags.some((value) => value.toLowerCase() === tag))
                return false;
            if (sellerId && entry.seller.id !== sellerId)
                return false;
            if (req.query.minPrice !== undefined && currentPrice < Number(req.query.minPrice) * 100)
                return false;
            if (req.query.maxPrice !== undefined && currentPrice > Number(req.query.maxPrice) * 100)
                return false;
            if (req.query.minRating !== undefined && entry.rating < Number(req.query.minRating))
                return false;
            if (req.query.free === "true" && currentPrice !== 0)
                return false;
            if (req.query.onSale === "true" && entry.price.discountPercent === 0)
                return false;
            if (q && !`${product.title} ${product.tagline ?? ""} ${product.description ?? ""} ${entry.tags.join(" ")}`.toLowerCase().includes(q))
                return false;
            return true;
        });
        const price = (row) => row.price.finalCents;
        const sorters = {
            popular: (a, b) => b.salesCount - a.salesCount || b.rating - a.rating,
            rating: (a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount,
            newest: (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
            price_asc: (a, b) => price(a) - price(b),
            price_desc: (a, b) => price(b) - price(a),
            relevance: (a, b) => Number(`${b.title} ${b.tagline}`.toLowerCase().includes(q)) - Number(`${a.title} ${a.tagline}`.toLowerCase().includes(q)) || b.salesCount - a.salesCount,
        };
        matched.sort(sorters[sort] ?? sorters.popular);
        const total = matched.length;
        const items = matched.slice((page - 1) * limit, page * limit).map(toProductCard);
        return res.json({ items, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
    }
    catch (error) {
        console.error("Marketplace product list failed:", error);
        return res.status(500).json({ message: "Could not load products." });
    }
}
export async function getMarketplaceProduct(req, res) {
    try {
        const product = await Product.findOne({ slug: req.params.slug }).lean();
        const viewerId = userIdOf(req);
        if (!product || (product.status !== "published" && String(product.partnerId) !== viewerId))
            return res.status(404).json({ message: "Product not found." });
        await Product.updateOne({ _id: product._id }, { $inc: { viewCount: 1 } });
        const [serialized] = await serializeProducts([product], viewerId);
        const [ratingRows, reviews, relatedRows] = await Promise.all([
            ProductReview.aggregate([
                { $match: { productId: product._id } },
                { $group: { _id: "$rating", count: { $sum: 1 }, average: { $avg: "$rating" } } },
            ]),
            ProductReview.find({ productId: product._id }).sort({ createdAt: -1 }).limit(50).lean(),
            Product.find({ _id: { $ne: product._id }, status: "published", $or: [{ categorySlug: legacyCategory(product) }, { tags: { $in: normalizeList(product.tags) } }] }).sort({ totalSales: -1 }).limit(4).lean(),
        ]);
        const ratingBreakdown = Object.fromEntries([5, 4, 3, 2, 1].map((rating) => [rating, ratingRows.find((row) => row._id === rating)?.count ?? 0]));
        const owned = await isOwned(String(product._id), viewerId, emailOf(req));
        const viewerReview = validId(viewerId) ? await ProductReview.findOne({ productId: product._id, reviewerId: objectId(viewerId) }).select("_id").lean() : null;
        const detail = {
            ...toProductCard(serialized),
            description: product.description,
            features: normalizeList(product.features),
            targetAudience: product.targetAudience ?? "",
            seoTitle: product.seoTitle ?? "",
            seoDescription: product.seoDescription ?? "",
            version: product.version ?? "1.0.0",
            file: product.file?.url ? { name: product.file.name, size: product.file.size, contentType: product.file.contentType } : null,
            screenshots: (product.screenshots ?? []).map((shot) => typeof shot === "string" ? { key: shot, url: shot } : shot),
            viewCount: Number(product.viewCount ?? 0) + 1,
            ratingBreakdown,
            related: (await serializeProducts(relatedRows, viewerId)).map(toProductCard),
            viewer: { owned: owned || String(product.partnerId) === viewerId, wishlisted: serialized.wishlisted, reviewed: Boolean(viewerReview), isSeller: String(product.partnerId) === viewerId },
        };
        return res.json(detail);
    }
    catch (error) {
        console.error("Marketplace product detail failed:", error);
        return res.status(500).json({ message: "Could not load this product." });
    }
}
export async function getCategories(_req, res) {
    try {
        const [categories, products] = await Promise.all([
            Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
            Product.find({ status: "published" }).select("categorySlug type").lean(),
        ]);
        const counts = new Map();
        for (const product of products) {
            const slug = legacyCategory(product);
            counts.set(slug, (counts.get(slug) ?? 0) + 1);
        }
        return res.json(categories.map((category) => ({ ...category, productCount: counts.get(category.slug) ?? 0, count: counts.get(category.slug) ?? 0 })));
    }
    catch (error) {
        console.error("Category list failed:", error);
        return res.status(500).json({ message: "Could not load categories." });
    }
}
export async function getMarketplaceStats(_req, res) {
    try {
        const published = await Product.find({ status: "published" }).select("partnerId totalSales price priceCents").lean();
        const reviews = await ProductReview.aggregate([{ $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]);
        const prices = published.map(cents);
        const rated = reviews[0];
        return res.json({
            products: published.length,
            sellers: new Set(published.map((product) => String(product.partnerId))).size,
            sales: published.reduce((sum, product) => sum + Number(product.totalSales ?? 0), 0),
            avgRating: rated ? Math.round(rated.average * 100) / 100 : 0,
            free: prices.filter((amount) => amount === 0).length,
        });
    }
    catch (error) {
        console.error("Marketplace stats failed:", error);
        return res.status(500).json({ message: "Could not load marketplace stats." });
    }
}
export async function getAdminOverview(req, res) {
    if (String(req.headers["x-user-role"] ?? "") !== "admin")
        return res.status(403).json({ message: "Forbidden." });
    try {
        const users = mongoose.connection.collection("users");
        const [creatorCount, publishedProducts, allProducts, sales] = await Promise.all([
            users.countDocuments({ role: "partner" }),
            Product.countDocuments({ status: "published" }),
            Product.countDocuments({}),
            Product.aggregate([{ $match: { status: "published" } }, { $group: { _id: null, sales: { $sum: "$totalSales" }, revenue: { $sum: "$totalRevenue" } } }]),
        ]);
        const creators = await users.find({ role: "partner" }, { projection: { name: 1, email: 1, partnerProfile: 1, createdAt: 1, totalSales: 1, totalRevenue: 1, isActive: 1 } }).sort({ createdAt: -1 }).limit(100).toArray();
        return res.json({ creators: creators.map((user) => ({ id: String(user._id), name: user.partnerProfile?.storeName || user.name || "Creator", email: user.email, slug: user.partnerProfile?.slug || "", isActive: user.isActive !== false, createdAt: user.createdAt, totalSales: Number(user.totalSales || 0), totalRevenue: Number(user.totalRevenue || 0) })), metrics: { creators: creatorCount, publishedProducts, allProducts, sales: Number(sales[0]?.sales || 0), revenueCents: Math.round(Number(sales[0]?.revenue || 0) * 100) } });
    }
    catch (error) {
        console.error("Admin overview failed:", error);
        return res.status(500).json({ message: "Could not load marketplace operations." });
    }
}
export async function getPublicSeller(req, res) {
    try {
        const users = mongoose.connection.collection("users");
        const lookup = validId(req.params.id) ? { _id: objectId(req.params.id) } : { "partnerProfile.slug": req.params.id };
        const user = await users.findOne(lookup, { projection: { name: 1, avatarUrl: 1, partnerProfile: 1, role: 1, createdAt: 1 } });
        if (!user || !["partner", "admin"].includes(user.role))
            return res.status(404).json({ message: "Creator not found." });
        const products = await Product.find({ partnerId: user._id, status: "published" }).select("totalSales").lean();
        return res.json({ id: String(user._id), name: user.partnerProfile?.storeName || user.name, bio: user.partnerProfile?.bio ?? "", avatarUrl: user.avatarUrl || null, joinedAt: user.createdAt, productCount: products.length, sales: products.reduce((n, item) => n + Number(item.totalSales ?? 0), 0) });
    }
    catch (error) {
        console.error("Public seller lookup failed:", error);
        return res.status(500).json({ message: "Could not load creator." });
    }
}
export async function getWishlist(req, res) {
    const userId = userIdOf(req);
    if (!validId(userId))
        return res.status(401).json({ message: "Sign in to view your wishlist." });
    try {
        const ids = await WishlistItem.find({ userId }).sort({ createdAt: -1 }).distinct("productId");
        const rows = await Product.find({ _id: { $in: ids }, status: "published" }).lean();
        const sorted = new Map(rows.map((product) => [String(product._id), product]));
        const ordered = ids.map((id) => sorted.get(String(id))).filter(Boolean);
        return res.json((await serializeProducts(ordered, userId)).map(toProductCard));
    }
    catch (error) {
        console.error("Wishlist read failed:", error);
        return res.status(500).json({ message: "Could not load your wishlist." });
    }
}
export async function addWishlistItem(req, res) {
    const userId = userIdOf(req);
    const { productId } = req.params;
    if (!validId(userId))
        return res.status(401).json({ message: "Sign in to save products." });
    if (!validId(productId))
        return res.status(400).json({ message: "Invalid product." });
    try {
        const product = await Product.findOne({ _id: productId, status: "published" }).select("_id partnerId").lean();
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        if (String(product.partnerId) === userId)
            return res.status(400).json({ message: "You cannot wishlist your own product." });
        await WishlistItem.updateOne({ userId: objectId(userId), productId: objectId(productId) }, { $setOnInsert: { userId: objectId(userId), productId: objectId(productId) } }, { upsert: true });
        return res.status(204).end();
    }
    catch (error) {
        console.error("Wishlist add failed:", error);
        return res.status(500).json({ message: "Could not save this product." });
    }
}
export async function removeWishlistItem(req, res) {
    const userId = userIdOf(req);
    if (!validId(userId))
        return res.status(401).json({ message: "Sign in to update your wishlist." });
    if (!validId(req.params.productId))
        return res.status(400).json({ message: "Invalid product." });
    try {
        await WishlistItem.deleteOne({ userId: objectId(userId), productId: objectId(req.params.productId) });
        return res.status(204).end();
    }
    catch (error) {
        console.error("Wishlist remove failed:", error);
        return res.status(500).json({ message: "Could not update your wishlist." });
    }
}
export async function getProductReviews(req, res) {
    if (!validId(req.params.id))
        return res.status(400).json({ message: "Invalid product." });
    try {
        const product = await Product.findOne({ _id: req.params.id, status: "published" }).select("_id").lean();
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        const reviews = await ProductReview.find({ productId: product._id }).sort({ createdAt: -1 }).limit(50).lean();
        return res.json(reviews.map((review) => ({ id: String(review._id), rating: review.rating, title: review.title || "", body: review.body || review.comment || "", comment: review.comment || review.body || "", verifiedPurchase: Boolean(review.verifiedPurchase), demoOnly: Boolean(review.demoOnly), createdAt: review.createdAt, author: review.reviewerName, avatarUrl: null })));
    }
    catch (error) {
        console.error("Product reviews read failed:", error);
        return res.status(500).json({ message: "Could not load reviews." });
    }
}
export async function submitProductReview(req, res) {
    const userId = userIdOf(req);
    const email = emailOf(req);
    const productId = req.params.id;
    const rating = Number(req.body?.rating);
    const title = String(req.body?.title ?? "").trim();
    const body = String(req.body?.body ?? req.body?.comment ?? "").trim();
    if (!validId(userId) || !email)
        return res.status(401).json({ message: "Sign in to write a review." });
    if (!validId(productId))
        return res.status(400).json({ message: "Invalid product." });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || title.length > 120 || body.length < 5 || body.length > 1000)
        return res.status(400).json({ message: "Add a 1–5 star rating and a review between 5 and 1,000 characters." });
    try {
        const product = await Product.findOne({ _id: productId, status: "published" }).select("_id partnerId").lean();
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        if (String(product.partnerId) === userId)
            return res.status(403).json({ message: "Creators cannot review their own products." });
        const verifiedPurchase = await isOwned(productId, userId, email);
        if (!verifiedPurchase)
            return res.status(403).json({ message: "Only customers who own this product can review it." });
        const reviewer = await mongoose.connection.collection("users").findOne({ _id: objectId(userId) }, { projection: { name: 1 } });
        const review = await ProductReview.findOneAndUpdate({ productId: product._id, reviewerId: objectId(userId) }, { $set: { reviewerName: reviewer?.name || email.split("@")[0], rating, title, body, comment: body, verifiedPurchase: true, demoOnly: false } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).lean();
        await redis.del(productsCacheKey, "public:products");
        return res.json({ ok: true, review: { id: String(review?._id), rating, title, body } });
    }
    catch (error) {
        if (error?.code === 11000)
            return res.status(409).json({ message: "You have already reviewed this product." });
        console.error("Product review save failed:", error);
        return res.status(500).json({ message: "Could not save this review." });
    }
}
export async function getLibrary(req, res) {
    const userId = userIdOf(req);
    const email = emailOf(req);
    if (!validId(userId))
        return res.status(401).json({ message: "Sign in to open your library." });
    try {
        const ownerConditions = [{ buyerId: objectId(userId) }];
        if (email)
            ownerConditions.push({ customerEmail: email });
        const orders = await mongoose.connection.collection("orders").find({ $or: ownerConditions, paymentStatus: "success" }).sort({ createdAt: -1 }).toArray();
        const firstOrderByProduct = new Map();
        for (const order of orders) {
            const productKey = String(order.productId ?? "");
            if (productKey && !firstOrderByProduct.has(productKey))
                firstOrderByProduct.set(productKey, order);
        }
        const ids = [...firstOrderByProduct.keys()].filter(validId).map(objectId);
        const products = await Product.find({ _id: { $in: ids } }).lean();
        const [serialized, categories, reviewIds] = await Promise.all([
            serializeProducts(products, userId),
            Category.find({ isActive: true }).lean(),
            ProductReview.find({ reviewerId: objectId(userId), productId: { $in: ids } }).distinct("productId"),
        ]);
        const productById = new Map(serialized.map((item) => [item.id, item]));
        const categoryBySlug = new Map(categories.map((item) => [item.slug, item]));
        const reviewed = new Set(reviewIds.map(String));
        const library = [...firstOrderByProduct.entries()].map(([id, order]) => {
            const product = productById.get(id);
            if (!product)
                return null;
            const item = product._source;
            const category = categoryBySlug.get(legacyCategory(item));
            return {
                id: product.id, slug: product.slug, title: product.title, tagline: product.tagline, thumbnailUrl: product.thumbnailUrl,
                category: category ? { slug: category.slug, name: category.name } : product.category,
                seller: product.seller.name, file: item.file?.url ? { name: item.file.name, size: item.file.size, contentType: item.file.contentType } : null, version: item.version ?? "1.0.0",
                updatedAt: item.updatedAt, purchasedAt: order.createdAt, orderId: String(order.checkoutId ?? order._id), receiptNumber: order.receiptNumber ?? "",
                reviewed: reviewed.has(id),
            };
        }).filter(Boolean).sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime());
        return res.json(library);
    }
    catch (error) {
        console.error("Library read failed:", error);
        return res.status(500).json({ message: "Could not load your library." });
    }
}
export async function downloadOwnedProduct(req, res) {
    const userId = userIdOf(req);
    const id = req.params.productId;
    if (!validId(userId))
        return res.status(401).json({ message: "Sign in to access downloads." });
    if (!validId(id))
        return res.status(400).json({ message: "Invalid product." });
    try {
        const product = await Product.findById(id).lean();
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        const owner = String(product.partnerId) === userId || await isOwned(id, userId, emailOf(req));
        if (!owner)
            return res.status(403).json({ message: "Purchase this product to access its files." });
        const hasFile = Boolean(product.file?.url || product.links?.some((link) => link.accessMode !== "view") || product.sampleDownloadUrl);
        if (!hasFile)
            return res.status(404).json({ message: "No downloadable file is available for this product." });
        return res.json({ url: `/api/downloads/${id}/file`, expiresIn: 300 });
    }
    catch (error) {
        console.error("Product download authorization failed:", error);
        return res.status(500).json({ message: "Could not prepare this download." });
    }
}
export async function streamOwnedProduct(req, res) {
    const userId = userIdOf(req);
    const productId = req.params.productId;
    if (!validId(userId))
        return res.status(401).json({ message: "Sign in to access downloads." });
    if (!validId(productId))
        return res.status(400).json({ message: "Invalid product." });
    try {
        const product = await Product.findById(productId).select("partnerId file links sampleDownloadUrl").lean();
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        const isSeller = String(product.partnerId) === userId;
        if (!isSeller && !await isOwned(productId, userId, emailOf(req)))
            return res.status(403).json({ message: "Purchase this product to access its files." });
        const rawUrl = product.file?.url || product.links?.find((link) => link.accessMode !== "view")?.url || product.sampleDownloadUrl;
        if (!rawUrl)
            return res.status(404).json({ message: "No downloadable file is available for this product." });
        const fileUrl = new URL(String(rawUrl));
        const trustedHost = fileUrl.hostname === "imagekit.io" || fileUrl.hostname.endsWith(".imagekit.io");
        if (fileUrl.protocol !== "https:" || !trustedHost)
            return res.status(400).json({ message: "This file is not stored on a supported host." });
        const fileResponse = await fetch(fileUrl);
        if (!fileResponse.ok || !fileResponse.body)
            return res.status(502).json({ message: "The product file could not be loaded." });
        const contentLength = Number(fileResponse.headers.get("content-length") ?? 0);
        if (contentLength > 30 * 1024 * 1024)
            return res.status(413).json({ message: "This file is too large to deliver (30 MB maximum)." });
        const buffer = Buffer.from(await fileResponse.arrayBuffer());
        if (buffer.length > 30 * 1024 * 1024)
            return res.status(413).json({ message: "This file is too large to deliver (30 MB maximum)." });
        const filename = String(product.file?.name || "product-download").split(/[\\/]/).pop()?.replace(/[\r\n"\\]/g, "_") || "product-download";
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Length", buffer.length);
        return res.end(buffer);
    }
    catch (error) {
        console.error("Owned product stream failed:", error);
        return res.status(502).json({ message: "Could not deliver this product file." });
    }
}
function productPayload(body, existing) {
    const title = String(body.title ?? existing?.title ?? "").trim();
    const categorySlug = String(body.categorySlug ?? body.category?.slug ?? existing?.categorySlug ?? "").trim().toLowerCase();
    const priceCents = body.priceCents !== undefined ? Number(body.priceCents) : body.price !== undefined ? Math.round(Number(body.price) * 100) : existing ? cents(existing) : 0;
    const features = normalizeList(body.features ?? existing?.features);
    const tags = normalizeList(body.tags ?? existing?.tags).map((tag) => tag.toLowerCase()).slice(0, 15);
    const file = body.file ?? existing?.file ?? {};
    return {
        title,
        tagline: body.tagline !== undefined ? String(body.tagline).trim() : existing?.tagline ?? "",
        description: body.description !== undefined ? String(body.description).trim() : existing?.description ?? "",
        categorySlug,
        tags,
        targetAudience: body.targetAudience !== undefined ? String(body.targetAudience).trim() : existing?.targetAudience ?? "",
        seoTitle: body.seoTitle !== undefined ? String(body.seoTitle).trim() : existing?.seoTitle ?? "",
        seoDescription: body.seoDescription !== undefined ? String(body.seoDescription).trim() : existing?.seoDescription ?? "",
        priceCents: Math.max(0, Math.min(9_990_000, Number.isFinite(priceCents) ? Math.round(priceCents) : 0)),
        price: Math.max(0, Math.min(99_900, (Number.isFinite(priceCents) ? priceCents : 0) / 100)),
        discountPercent: Math.max(0, Math.min(90, Number(body.discountPercent ?? existing?.discountPercent ?? 0) || 0)),
        discountEndsAt: body.discountEndsAt !== undefined ? body.discountEndsAt ? new Date(body.discountEndsAt) : null : existing?.discountEndsAt ?? null,
        version: body.version !== undefined ? String(body.version).trim() : existing?.version ?? "1.0.0",
        file: { name: String(file.name ?? ""), url: String(file.url ?? ""), size: Number(file.size) || 0, contentType: String(file.contentType ?? "") },
        screenshots: Array.isArray(body.screenshots) ? body.screenshots.map((shot) => typeof shot === "string" ? { key: shot, url: shot } : shot).slice(0, 8) : existing?.screenshots ?? [],
        thumbnailUrl: body.thumbnailUrl !== undefined ? String(body.thumbnailUrl) : existing?.thumbnailUrl ?? "",
        demoUrl: body.demoUrl !== undefined ? String(body.demoUrl) : existing?.demoUrl ?? "",
        status: body.status === "published" ? "published" : body.status === "draft" ? "draft" : existing?.status ?? "draft",
        type: { "ui-kits": "ui-kit", "code-templates": "source-code", ebooks: "ebook", fonts: "other", icons: "other", illustrations: "other", presets: "other", audio: "other", "notion-templates": "template" }[categorySlug] ?? existing?.type ?? "other",
        features: features.join("\n"),
        includedFiles: body.includedFiles ?? existing?.includedFiles ?? "",
        fileFormats: body.fileFormats ?? existing?.fileFormats ?? "",
        compatibility: body.compatibility ?? existing?.compatibility ?? "",
        setupInstructions: body.setupInstructions ?? existing?.setupInstructions ?? "",
        faqs: body.faqs ?? existing?.faqs ?? [],
        supportEmail: body.supportEmail ?? existing?.supportEmail ?? "",
        updatesPolicy: body.updatesPolicy ?? existing?.updatesPolicy ?? "",
        refundPolicy: body.refundPolicy ?? existing?.refundPolicy ?? "",
    };
}
async function serializeDetail(product, viewerId, includeFileUrl = false) {
    const [serialized] = await serializeProducts([product], viewerId);
    const viewerOwns = await isOwned(String(product._id), viewerId, "");
    const review = validId(viewerId) ? await ProductReview.findOne({ productId: product._id, reviewerId: objectId(viewerId) }).select("_id").lean() : null;
    return {
        ...toProductCard(serialized),
        description: product.description,
        features: normalizeList(product.features),
        targetAudience: product.targetAudience ?? "",
        seoTitle: product.seoTitle ?? "",
        seoDescription: product.seoDescription ?? "",
        version: product.version ?? "1.0.0",
        file: product.file?.url ? (includeFileUrl ? product.file : { name: product.file.name, size: product.file.size, contentType: product.file.contentType }) : null,
        screenshots: product.screenshots ?? [],
        viewCount: Number(product.viewCount ?? 0),
        viewer: { owned: viewerOwns || String(product.partnerId) === viewerId, wishlisted: serialized.wishlisted, reviewed: Boolean(review), isSeller: String(product.partnerId) === viewerId },
    };
}
export async function getSellerProducts(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to manage products." });
    if (!validId(sellerId))
        return res.status(401).json({ message: "Sign in to open your studio." });
    try {
        const rows = await Product.find({ partnerId: sellerId }).sort({ updatedAt: -1 }).lean();
        const serialized = await serializeProducts(rows, sellerId);
        return res.json(serialized.map((record) => ({ ...toProductCard(record), viewCount: Number(record._source.viewCount ?? 0), revenueCents: Math.round(Number(record._source.totalRevenue ?? 0) * 100) })));
    }
    catch (error) {
        console.error("Seller product list failed:", error);
        return res.status(500).json({ message: "Could not load your products." });
    }
}
export async function getSellerProduct(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to manage products." });
    if (!validId(sellerId) || !validId(req.params.id))
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const product = await Product.findOne({ _id: req.params.id, partnerId: sellerId }).lean();
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        return res.json(await serializeDetail(product, sellerId, true));
    }
    catch (error) {
        console.error("Seller product read failed:", error);
        return res.status(500).json({ message: "Could not load this product." });
    }
}
export async function saveSellerProduct(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to manage products." });
    if (!validId(sellerId))
        return res.status(401).json({ message: "Sign in to manage products." });
    const payload = productPayload(req.body);
    if (payload.title.length < 3)
        return res.status(400).json({ message: "Product title must contain at least three characters." });
    if (!payload.categorySlug || !await Category.exists({ slug: payload.categorySlug, isActive: true }))
        return res.status(400).json({ message: "Choose a valid category." });
    if (payload.status === "published" && !payload.file.url)
        return res.status(400).json({ message: "Upload the product file before publishing." });
    try {
        const baseSlug = slugify(payload.title);
        let slug = baseSlug;
        let suffix = 2;
        while (await Product.exists({ slug }))
            slug = `${baseSlug}-${suffix++}`;
        const product = await Product.create({ ...payload, partnerId: objectId(sellerId), slug, status: payload.status, links: payload.file.url ? [{ title: payload.file.name || "Product file", url: payload.file.url, accessMode: "download" }] : [] });
        await redis.del(productsCacheKey, "public:products");
        return res.status(201).json(await serializeDetail(product.toObject(), sellerId));
    }
    catch (error) {
        if (error?.code === 11000)
            return res.status(409).json({ message: "That product URL is already taken." });
        console.error("Seller product creation failed:", error);
        return res.status(500).json({ message: "Could not save this product." });
    }
}
export async function updateSellerProduct(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to manage products." });
    if (!validId(sellerId) || !validId(req.params.id))
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const product = await Product.findOne({ _id: req.params.id, partnerId: sellerId });
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        const payload = productPayload(req.body, product.toObject());
        if (payload.title.length < 3)
            return res.status(400).json({ message: "Product title must contain at least three characters." });
        if (!await Category.exists({ slug: payload.categorySlug, isActive: true }))
            return res.status(400).json({ message: "Choose a valid category." });
        if (payload.status === "published" && !payload.file.url)
            return res.status(400).json({ message: "Upload the product file before publishing." });
        Object.assign(product, payload);
        if (payload.file.url)
            product.links = [{ title: payload.file.name || "Product file", url: payload.file.url, accessMode: "download" }];
        await product.save();
        await redis.del(productsCacheKey, "public:products", `products:${sellerId}`);
        return res.json(await serializeDetail(product.toObject(), sellerId));
    }
    catch (error) {
        if (error?.code === 11000)
            return res.status(409).json({ message: "That product URL is already taken." });
        console.error("Seller product update failed:", error);
        return res.status(500).json({ message: "Could not update this product." });
    }
}
export async function updateSellerPricing(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to manage products." });
    if (!validId(sellerId) || !validId(req.params.id))
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const product = await Product.findOne({ _id: req.params.id, partnerId: sellerId });
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        const payload = productPayload({ ...product.toObject(), ...req.body }, product.toObject());
        if (payload.status === "published" && !payload.file.url)
            return res.status(400).json({ message: "Upload the product file before publishing." });
        product.priceCents = payload.priceCents;
        product.price = payload.price;
        product.discountPercent = payload.discountPercent;
        product.discountEndsAt = payload.discountEndsAt;
        product.status = payload.status;
        await product.save();
        await redis.del(productsCacheKey, "public:products", `products:${sellerId}`);
        return res.json(toProductCard((await serializeProducts([product.toObject()], sellerId))[0]));
    }
    catch (error) {
        console.error("Seller pricing update failed:", error);
        return res.status(500).json({ message: "Could not update pricing." });
    }
}
export async function deleteSellerProduct(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to manage products." });
    if (!validId(sellerId) || !validId(req.params.id))
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const product = await Product.findOne({ _id: req.params.id, partnerId: sellerId });
        if (!product)
            return res.status(404).json({ message: "Product not found." });
        product.status = "draft";
        await product.save();
        await redis.del(productsCacheKey, "public:products", `products:${sellerId}`);
        return res.json({ success: true });
    }
    catch (error) {
        console.error("Seller product archive failed:", error);
        return res.status(500).json({ message: "Could not remove this product." });
    }
}
export async function getSellerOrders(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to view orders." });
    if (!validId(sellerId))
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
        const orders = await mongoose.connection.collection("orders").find({ partnerId: objectId(sellerId), paymentStatus: "success" }).sort({ createdAt: -1 }).limit(limit).toArray();
        return res.json(orders.map((order) => ({ id: String(order._id), title: order.productTitle, priceCents: order.priceCents ?? Math.round(Number(order.productPrice ?? 0) * 100), listPriceCents: order.listPriceCents ?? Math.round(Number(order.productPrice ?? 0) * 100), receiptNumber: order.receiptNumber ?? "", paidAt: order.createdAt, buyer: { name: order.customerName, email: order.customerEmail } })));
    }
    catch (error) {
        console.error("Seller orders read failed:", error);
        return res.status(500).json({ message: "Could not load sales." });
    }
}
export async function getSellerReviews(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to view reviews." });
    if (!validId(sellerId))
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const products = await Product.find({ partnerId: sellerId }).select("_id title slug").lean();
        const byId = new Map(products.map((product) => [String(product._id), product]));
        const reviews = await ProductReview.find({ productId: { $in: products.map((product) => product._id) } }).sort({ createdAt: -1 }).limit(100).lean();
        return res.json(reviews.map((review) => ({ id: String(review._id), rating: review.rating, title: review.title ?? "", body: review.body || review.comment || "", createdAt: review.createdAt, author: review.reviewerName, avatarUrl: null, product: { title: byId.get(String(review.productId))?.title, slug: byId.get(String(review.productId))?.slug } })));
    }
    catch (error) {
        console.error("Seller reviews read failed:", error);
        return res.status(500).json({ message: "Could not load reviews." });
    }
}
export async function getSellerStats(req, res) {
    const sellerId = userIdOf(req);
    if (!isSeller(req))
        return res.status(403).json({ message: "Open a seller studio to view analytics." });
    if (!validId(sellerId))
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
        const since = new Date(Date.now() - days * 86_400_000);
        const previousSince = new Date(since.getTime() - days * 86_400_000);
        const products = await Product.find({ partnerId: sellerId }).lean();
        const ids = products.map((product) => product._id);
        const orders = await mongoose.connection.collection("orders").find({ partnerId: objectId(sellerId), paymentStatus: "success" }).sort({ createdAt: 1 }).toArray();
        const inPeriod = orders.filter((order) => new Date(order.createdAt).getTime() >= since.getTime());
        const previous = orders.filter((order) => new Date(order.createdAt).getTime() >= previousSince.getTime() && new Date(order.createdAt).getTime() < since.getTime());
        const amountCents = (order) => order.priceCents ?? Math.round(Number(order.productPrice ?? 0) * 100);
        const periodSeries = Array.from({ length: days }, (_, index) => {
            const date = new Date(Date.now() - (days - index - 1) * 86_400_000);
            date.setHours(0, 0, 0, 0);
            const next = new Date(date);
            next.setDate(next.getDate() + 1);
            const dayOrders = orders.filter((order) => new Date(order.createdAt) >= date && new Date(order.createdAt) < next);
            return { date: date.toISOString().slice(0, 10), revenueCents: dayOrders.reduce((sum, order) => sum + amountCents(order), 0), sales: dayOrders.length };
        });
        const topProducts = products.map((product) => {
            const productOrders = orders.filter((order) => String(order.productId) === String(product._id));
            return { id: String(product._id), title: product.title, slug: product.slug, priceCents: cents(product), views: Number(product.viewCount ?? 0), sales: productOrders.length, revenueCents: productOrders.reduce((sum, order) => sum + amountCents(order), 0) };
        }).sort((a, b) => b.revenueCents - a.revenueCents || b.sales - a.sales).slice(0, 6);
        const reviewRows = await ProductReview.aggregate([{ $match: { productId: { $in: ids } } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]);
        const sales = orders.length;
        const views = products.reduce((sum, product) => sum + Number(product.viewCount ?? 0), 0);
        return res.json({
            days, revenueCents: orders.reduce((sum, order) => sum + amountCents(order), 0), sales,
            customers: new Set(orders.map((order) => order.customerEmail)).size,
            periodRevenueCents: inPeriod.reduce((sum, order) => sum + amountCents(order), 0), periodSales: inPeriod.length,
            previousPeriodRevenueCents: previous.reduce((sum, order) => sum + amountCents(order), 0),
            published: products.filter((product) => product.status === "published").length,
            drafts: products.filter((product) => product.status === "draft").length,
            views, avgRating: reviewRows[0]?.average ? Math.round(reviewRows[0].average * 100) / 100 : 0,
            conversionRate: views ? sales / views : 0, series: periodSeries, topProducts,
        });
    }
    catch (error) {
        console.error("Seller analytics failed:", error);
        return res.status(500).json({ message: "Could not load seller analytics." });
    }
}
export async function getOrderPaymentConfig(_req, res) {
    return res.json({ provider: "demo", testMode: true });
}
export function clearMarketplaceProductCache() {
    return redis.del(productsCacheKey, "public:products");
}

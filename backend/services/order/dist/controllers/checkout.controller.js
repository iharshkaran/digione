import mongoose from "mongoose";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import Checkout from "../models/checkout.model.js";
import Order from "../models/order.model.js";
import redis from "../../../../shared/redis/redis.js";
const validId = (value) => typeof value === "string" && mongoose.isValidObjectId(value);
const userIdOf = (req) => String(req.headers["x-user-id"] ?? "");
const emailOf = (req) => String(req.headers["x-user-email"] ?? "").trim().toLowerCase();
const nameOf = (req) => String(req.headers["x-user-name"] ?? "").trim();
const id = (value) => new mongoose.Types.ObjectId(value);
function razorpayClient() {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    if (!key_id || !key_secret)
        return null;
    return { key_id, client: new Razorpay({ key_id, key_secret }) };
}
function unitPrice(product) {
    const listPriceCents = Number.isFinite(product.priceCents) ? Math.round(product.priceCents) : Math.round(Number(product.price ?? 0) * 100);
    const activeDiscount = Number(product.discountPercent) > 0 && (!product.discountEndsAt || new Date(product.discountEndsAt).getTime() > Date.now());
    const discountPercent = activeDiscount ? Math.min(90, Math.max(0, Number(product.discountPercent))) : 0;
    return { listPriceCents, discountPercent, unitPriceCents: Math.round(listPriceCents * (1 - discountPercent / 100)) };
}
function receiptNumber() {
    return `DGN-${new Date().getFullYear()}-${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}
async function recordPaidCheckout(checkout, paymentRef = "demo") {
    const now = new Date();
    const updated = await Checkout.findOneAndUpdate({ _id: checkout._id, status: "pending" }, { $set: { status: "paid", paymentRef, paidAt: now } }, { new: true });
    if (!updated)
        return Checkout.findById(checkout._id);
    await Order.updateMany({ checkoutId: checkout._id }, { $set: { paymentStatus: "success" } });
    const products = mongoose.connection.collection("products");
    const users = mongoose.connection.collection("users");
    for (const item of checkout.items) {
        const sellerAmount = item.unitPriceCents / 100 * 0.95;
        await products.updateOne({ _id: item.productId }, { $inc: { totalSales: 1, totalRevenue: sellerAmount } });
        await users.updateOne({ _id: item.sellerId }, { $inc: { totalSales: 1, totalRevenue: sellerAmount } });
    }
    await redis.del("orders:all", "marketplace:products:v1", "public:products");
    return updated;
}
export async function getPaymentConfig(_req, res) {
    const config = razorpayClient();
    return res.json(config
        ? { provider: "razorpay", testMode: process.env.RAZORPAY_TEST_MODE !== "false", keyId: config.key_id }
        : { provider: "demo", testMode: true });
}
export async function createCheckout(req, res) {
    const buyerId = userIdOf(req);
    const buyerEmail = emailOf(req);
    if (!validId(buyerId) || !buyerEmail)
        return res.status(401).json({ message: "Sign in before checkout." });
    const productIds = [...new Set(Array.isArray(req.body?.productIds) ? req.body.productIds.map(String) : [])];
    if (!productIds.length || productIds.length > 30 || productIds.some((productId) => !validId(productId)))
        return res.status(400).json({ message: "Choose valid products to check out." });
    try {
        const productRows = await mongoose.connection.collection("products").find({ _id: { $in: productIds.map((productId) => id(productId)) }, status: "published" }).toArray();
        if (productRows.length !== productIds.length)
            return res.status(409).json({ message: "Some items are no longer available. Refresh your cart." });
        const productById = new Map(productRows.map((product) => [String(product._id), product]));
        const orderedProducts = productIds.map((productId) => productById.get(productId));
        if (orderedProducts.some((product) => String(product.partnerId) === buyerId))
            return res.status(400).json({ message: "You cannot purchase your own product." });
        const alreadyOwned = await mongoose.connection.collection("orders").findOne({
            productId: { $in: productIds.map(id) }, paymentStatus: "success",
            $or: [{ buyerId: id(buyerId) }, { customerEmail: buyerEmail }],
        }, { projection: { productId: 1 } });
        if (alreadyOwned) {
            const ownedIds = await mongoose.connection.collection("orders").distinct("productId", {
                productId: { $in: productIds.map(id) }, paymentStatus: "success",
                $or: [{ buyerId: id(buyerId) }, { customerEmail: buyerEmail }],
            });
            return res.status(409).json({ message: "You already own some of these items. They are in your library.", ownedIds: ownedIds.map(String) });
        }
        const sellerIds = [...new Map(orderedProducts.map((product) => [String(product.partnerId), product.partnerId])).values()];
        const sellers = await mongoose.connection.collection("users").find({ _id: { $in: sellerIds } }, { projection: { email: 1 } }).toArray();
        const sellerEmail = new Map(sellers.map((seller) => [String(seller._id), seller.email]));
        const items = orderedProducts.map((product) => {
            const prices = unitPrice(product);
            return {
                productId: product._id, sellerId: product.partnerId, title: product.title, slug: product.slug,
                thumbnailUrl: product.thumbnailUrl ?? "", categorySlug: product.categorySlug ?? "",
                ...prices,
            };
        });
        const subtotalCents = items.reduce((sum, item) => sum + item.listPriceCents, 0);
        const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents, 0);
        const checkout = await Checkout.create({
            buyerId: id(buyerId), buyerName: nameOf(req) || buyerEmail.split("@")[0], buyerEmail,
            receiptNumber: receiptNumber(), items, subtotalCents, discountCents: subtotalCents - totalCents,
            totalCents, currency: "INR", status: totalCents === 0 ? "paid" : "pending", paymentProvider: razorpayClient() ? "razorpay" : "demo",
            paymentRef: totalCents === 0 ? "free-claim" : "",
            ...(totalCents === 0 ? { paidAt: new Date() } : {}),
        });
        const itemOrders = await Order.insertMany(items.map((item) => {
            const product = productById.get(String(item.productId));
            const links = product.file?.url
                ? [{ title: product.file.name || "Product file", url: product.file.url, accessMode: "download" }]
                : Array.isArray(product.links) ? product.links : [];
            return {
                checkoutId: checkout._id, buyerId: id(buyerId), receiptNumber: checkout.receiptNumber,
                productId: item.productId, partnerId: item.sellerId, productTitle: item.title,
                productPrice: item.unitPriceCents / 100, listPriceCents: item.listPriceCents, priceCents: item.unitPriceCents,
                partnerEmail: sellerEmail.get(String(item.sellerId)) || "support@digione.local",
                links, customerName: checkout.buyerName, customerEmail: buyerEmail,
                paymentStatus: totalCents === 0 ? "success" : "pending",
                partnerAmount: item.unitPriceCents / 100 * 0.95, adminAmount: item.unitPriceCents / 100 * 0.05,
            };
        }));
        if (totalCents === 0) {
            const products = mongoose.connection.collection("products");
            const users = mongoose.connection.collection("users");
            for (const item of items) {
                const sellerAmount = item.unitPriceCents / 100 * 0.95;
                await products.updateOne({ _id: item.productId }, { $inc: { totalSales: 1, totalRevenue: sellerAmount } });
                await users.updateOne({ _id: item.sellerId }, { $inc: { totalSales: 1, totalRevenue: sellerAmount } });
            }
        }
        await redis.del("orders:all");
        return res.status(201).json({
            orderId: String(checkout._id), totalCents, subtotalCents, discountCents: subtotalCents - totalCents,
            status: checkout.status, items: itemOrders.map((item) => ({ productId: String(item.productId), title: item.productTitle, priceCents: item.priceCents })),
        });
    }
    catch (error) {
        console.error("Checkout creation failed:", error);
        return res.status(500).json({ message: "Could not create checkout." });
    }
}
export async function createRazorpayOrder(req, res) {
    const buyerId = userIdOf(req);
    if (!validId(buyerId) || !validId(req.params.orderId))
        return res.status(401).json({ message: "Sign in to complete payment." });
    const config = razorpayClient();
    if (!config)
        return res.status(503).json({ message: "Razorpay is not configured on the server." });
    try {
        const checkout = await Checkout.findOne({ _id: req.params.orderId, buyerId });
        if (!checkout)
            return res.status(404).json({ message: "Checkout not found." });
        if (checkout.status === "paid")
            return res.json({ status: "paid", orderId: String(checkout._id), receiptNumber: checkout.receiptNumber });
        if (checkout.status !== "pending")
            return res.status(409).json({ message: "This checkout is no longer payable." });
        if (checkout.paymentProvider !== "razorpay")
            return res.status(409).json({ message: "This checkout was created in demo mode. Start checkout again." });
        let providerOrderId = checkout.razorpayOrderId;
        if (!providerOrderId) {
            const created = await config.client.orders.create({
                amount: checkout.totalCents,
                currency: checkout.currency,
                receipt: checkout.receiptNumber,
                notes: { checkoutId: String(checkout._id), buyerId },
            });
            providerOrderId = created.id;
            checkout.razorpayOrderId = providerOrderId;
            await checkout.save();
        }
        return res.json({ keyId: config.key_id, razorpayOrderId: providerOrderId, amount: checkout.totalCents, currency: checkout.currency, name: "Digione", description: `Checkout ${checkout.receiptNumber}`, prefill: { name: checkout.buyerName, email: checkout.buyerEmail } });
    }
    catch (error) {
        console.error("Razorpay order creation failed:", error);
        return res.status(502).json({ message: "Could not start Razorpay checkout." });
    }
}
export async function verifyRazorpayPayment(req, res) {
    const buyerId = userIdOf(req);
    if (!validId(buyerId) || !validId(req.params.orderId))
        return res.status(401).json({ message: "Sign in to verify payment." });
    const config = razorpayClient();
    if (!config)
        return res.status(503).json({ message: "Razorpay is not configured on the server." });
    const paymentId = typeof req.body?.razorpay_payment_id === "string" ? req.body.razorpay_payment_id : "";
    const providerOrderId = typeof req.body?.razorpay_order_id === "string" ? req.body.razorpay_order_id : "";
    const signature = typeof req.body?.razorpay_signature === "string" ? req.body.razorpay_signature : "";
    if (!paymentId || !providerOrderId || !signature)
        return res.status(400).json({ message: "Razorpay payment details are incomplete." });
    try {
        const checkout = await Checkout.findOne({ _id: req.params.orderId, buyerId });
        if (!checkout)
            return res.status(404).json({ message: "Checkout not found." });
        if (checkout.status === "paid")
            return res.json({ status: "paid", orderId: String(checkout._id), receiptNumber: checkout.receiptNumber });
        if (checkout.status !== "pending" || checkout.razorpayOrderId !== providerOrderId)
            return res.status(409).json({ message: "Payment does not match this checkout." });
        const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(`${providerOrderId}|${paymentId}`).digest();
        const received = Buffer.from(signature, "hex");
        if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected))
            return res.status(400).json({ message: "Razorpay signature verification failed." });
        const payment = await config.client.payments.fetch(paymentId);
        if (payment.order_id !== providerOrderId || payment.amount !== checkout.totalCents || payment.currency !== checkout.currency)
            return res.status(400).json({ message: "Payment amount or order does not match." });
        if (payment.status !== "captured")
            return res.status(409).json({ message: "Payment is not captured yet. Digione will unlock the order after confirmation." });
        const paid = await recordPaidCheckout(checkout, paymentId);
        await Checkout.updateOne({ _id: checkout._id }, { $set: { paymentProvider: "razorpay", razorpayPaymentId: paymentId } });
        return res.json({ status: paid?.status ?? "paid", orderId: String(checkout._id), receiptNumber: checkout.receiptNumber });
    }
    catch (error) {
        console.error("Razorpay payment verification failed:", error);
        return res.status(502).json({ message: "Could not verify the payment with Razorpay." });
    }
}
export async function handleRazorpayWebhook(req, res) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = String(req.headers["x-razorpay-signature"] ?? "");
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from("");
    if (!secret || !signature || !rawBody.length)
        return res.status(400).json({ message: "Webhook configuration or signature is missing." });
    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest();
    let received;
    try {
        received = Buffer.from(signature, "hex");
    }
    catch {
        return res.status(400).json({ message: "Invalid webhook signature." });
    }
    if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected))
        return res.status(400).json({ message: "Invalid webhook signature." });
    try {
        const event = JSON.parse(rawBody.toString("utf8"));
        if (event.event !== "payment.captured" && event.event !== "order.paid")
            return res.json({ received: true, ignored: true });
        const entity = event.payload?.payment?.entity ?? event.payload?.order?.entity;
        const providerOrderId = entity?.order_id ?? entity?.id;
        if (!providerOrderId)
            return res.json({ received: true, ignored: true });
        const checkout = await Checkout.findOne({ razorpayOrderId: providerOrderId });
        if (!checkout)
            return res.json({ received: true, ignored: true });
        if (Number(entity.amount) !== checkout.totalCents || entity.currency !== checkout.currency)
            return res.status(400).json({ message: "Webhook payment amount does not match checkout." });
        if (event.event === "payment.captured" && entity.status !== "captured")
            return res.json({ received: true, ignored: true });
        await recordPaidCheckout(checkout, String(entity.id ?? "razorpay_webhook"));
        await Checkout.updateOne({ _id: checkout._id }, { $set: { paymentProvider: "razorpay", razorpayPaymentId: String(entity.id ?? "") } });
        return res.json({ received: true });
    }
    catch (error) {
        console.error("Razorpay webhook handling failed:", error);
        return res.status(400).json({ message: "Invalid Razorpay webhook payload." });
    }
}
export async function payDemoCheckout(req, res) {
    const buyerId = userIdOf(req);
    if (!validId(buyerId) || !validId(req.params.orderId))
        return res.status(401).json({ message: "Sign in to complete payment." });
    try {
        const checkout = await Checkout.findOne({ _id: req.params.orderId, buyerId });
        if (!checkout)
            return res.status(404).json({ message: "Checkout not found." });
        if (checkout.status === "paid")
            return res.json({ status: "paid", orderId: String(checkout._id), receiptNumber: checkout.receiptNumber });
        if (checkout.paymentProvider === "razorpay")
            return res.status(409).json({ message: "Use Razorpay Checkout to pay this order." });
        if (checkout.status !== "pending")
            return res.status(409).json({ message: "This checkout is no longer payable." });
        // Demo mode deliberately does not accept or store card details.
        const paid = await recordPaidCheckout(checkout, `demo_${crypto.randomUUID()}`);
        return res.json({ status: paid?.status ?? "paid", orderId: String(checkout._id), receiptNumber: checkout.receiptNumber });
    }
    catch (error) {
        console.error("Demo checkout payment failed:", error);
        return res.status(500).json({ message: "Could not complete this payment." });
    }
}
function checkoutReceipt(checkout) {
    return {
        id: String(checkout._id), receiptNumber: checkout.receiptNumber, status: checkout.status,
        subtotalCents: checkout.subtotalCents, discountCents: checkout.discountCents, totalCents: checkout.totalCents,
        paymentProvider: checkout.paymentProvider, paymentRef: checkout.paymentRef ?? "", last4: null,
        createdAt: checkout.createdAt, paidAt: checkout.paidAt,
        buyer: { name: checkout.buyerName, email: checkout.buyerEmail },
        items: checkout.items.map((item) => ({
            productId: String(item.productId), slug: item.slug, title: item.title, seller: String(item.sellerId),
            priceCents: item.unitPriceCents, listPriceCents: item.listPriceCents, thumbnailUrl: item.thumbnailUrl || null,
            category: { slug: item.categorySlug },
        })),
    };
}
export async function getCheckoutReceipt(req, res) {
    const buyerId = userIdOf(req);
    const buyerEmail = emailOf(req);
    if (!validId(buyerId) || !validId(req.params.orderId))
        return res.status(401).json({ message: "Sign in to view this order." });
    try {
        const checkout = await Checkout.findOne({ _id: req.params.orderId, buyerId }).lean();
        if (checkout)
            return res.json(checkoutReceipt(checkout));
        const legacy = await Order.findOne({ _id: req.params.orderId, $or: [{ buyerId }, { customerEmail: buyerEmail }] }).lean();
        if (!legacy)
            return res.status(404).json({ message: "Order not found." });
        const status = legacy.paymentStatus === "success" ? "paid" : legacy.paymentStatus;
        return res.json({ id: String(legacy._id), receiptNumber: legacy.receiptNumber || `DGN-${String(legacy._id).slice(-8)}`, status, subtotalCents: legacy.priceCents ?? Math.round(legacy.productPrice * 100), discountCents: 0, totalCents: legacy.priceCents ?? Math.round(legacy.productPrice * 100), paymentProvider: "legacy", paymentRef: legacy.razorpayPaymentId ?? "", createdAt: legacy.createdAt, paidAt: legacy.paymentStatus === "success" ? legacy.updatedAt : null, buyer: { name: legacy.customerName, email: legacy.customerEmail }, items: [{ productId: String(legacy.productId), title: legacy.productTitle, priceCents: legacy.priceCents ?? Math.round(legacy.productPrice * 100), listPriceCents: legacy.listPriceCents ?? Math.round(legacy.productPrice * 100), seller: legacy.partnerEmail, category: { slug: "" } }] });
    }
    catch (error) {
        console.error("Checkout receipt read failed:", error);
        return res.status(500).json({ message: "Could not load this order." });
    }
}
export async function getBuyerCheckouts(req, res) {
    const buyerId = userIdOf(req);
    const buyerEmail = emailOf(req);
    if (!validId(buyerId))
        return res.status(401).json({ message: "Sign in to view your orders." });
    try {
        const [checkouts, legacyOrders] = await Promise.all([
            Checkout.find({ buyerId, status: "paid" }).sort({ paidAt: -1 }).lean(),
            Order.find({ $or: [{ buyerId }, { customerEmail: buyerEmail }], checkoutId: { $exists: false }, paymentStatus: "success" }).sort({ createdAt: -1 }).lean(),
        ]);
        const rows = checkouts.map((checkout) => ({ id: String(checkout._id), receiptNumber: checkout.receiptNumber, status: "paid", totalCents: checkout.totalCents, createdAt: checkout.createdAt, paidAt: checkout.paidAt, items: checkout.items.map((item) => ({ productId: String(item.productId), title: item.title, priceCents: item.unitPriceCents })) }));
        for (const order of legacyOrders)
            rows.push({ id: String(order._id), receiptNumber: order.receiptNumber || `DGN-${String(order._id).slice(-8)}`, status: "paid", totalCents: order.priceCents ?? Math.round(order.productPrice * 100), createdAt: order.createdAt, paidAt: order.updatedAt, items: [{ productId: String(order.productId), title: order.productTitle, priceCents: order.priceCents ?? Math.round(order.productPrice * 100) }] });
        return res.json(rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }
    catch (error) {
        console.error("Buyer order list failed:", error);
        return res.status(500).json({ message: "Could not load your orders." });
    }
}
export async function claimFreeProduct(req, res) {
    const buyerId = userIdOf(req);
    const buyerEmail = emailOf(req);
    if (!validId(buyerId) || !buyerEmail)
        return res.status(401).json({ message: "Sign in to claim this product." });
    if (!validId(req.params.productId))
        return res.status(400).json({ message: "Invalid product." });
    try {
        const exists = await mongoose.connection.collection("products").findOne({ _id: id(req.params.productId), status: "published" });
        if (!exists)
            return res.status(404).json({ message: "Product not found." });
        if (unitPrice(exists).unitPriceCents !== 0)
            return res.status(400).json({ message: "This product is not free." });
        const alreadyOwned = await mongoose.connection.collection("orders").findOne({ productId: id(req.params.productId), paymentStatus: "success", $or: [{ buyerId: id(buyerId) }, { customerEmail: buyerEmail }] });
        if (alreadyOwned)
            return res.json({ status: "owned", orderId: String(alreadyOwned.checkoutId ?? alreadyOwned._id) });
        const result = await createCheckout({ ...req, body: { productIds: [req.params.productId] } }, res);
        return result;
    }
    catch (error) {
        console.error("Free product claim failed:", error);
        return res.status(500).json({ message: "Could not claim this product." });
    }
}
export async function getAdminOrders(req, res) {
    if (String(req.headers["x-user-role"] ?? "") !== "admin")
        return res.status(403).json({ message: "Forbidden." });
    try {
        const rows = await Order.find().sort({ createdAt: -1 }).limit(500).lean();
        return res.json(rows);
    }
    catch (error) {
        console.error("Admin orders read failed:", error);
        return res.status(500).json({ message: "Could not load orders." });
    }
}

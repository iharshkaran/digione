import mongoose, { Schema } from "mongoose";
const checkoutItemSchema = new Schema({
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sellerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, default: "" },
    categorySlug: { type: String, default: "" },
    listPriceCents: { type: Number, required: true, min: 0 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 90 },
}, { _id: false });
const checkoutSchema = new Schema({
    buyerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    buyerName: { type: String, required: true, trim: true, maxlength: 100 },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    items: { type: [checkoutItemSchema], required: true, validate: [(items) => items.length > 0, "Checkout requires at least one product."] },
    subtotalCents: { type: Number, required: true, min: 0 },
    discountCents: { type: Number, required: true, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    status: { type: String, enum: ["pending", "paid", "failed", "cancelled"], default: "pending", index: true },
    paymentProvider: { type: String, enum: ["demo", "razorpay"], default: "demo" },
    paymentRef: { type: String, default: "" },
    razorpayOrderId: { type: String, default: "", index: true, sparse: true },
    razorpayPaymentId: { type: String, default: "" },
    paidAt: { type: Date, default: null },
}, { timestamps: true });
checkoutSchema.index({ buyerId: 1, createdAt: -1 });
checkoutSchema.index({ status: 1, createdAt: -1 });
export default mongoose.model("Checkout", checkoutSchema);

import mongoose, { Schema, type Document } from "mongoose";

export interface ICheckoutItem {
  productId: mongoose.Types.ObjectId;
  sellerId: mongoose.Types.ObjectId;
  title: string;
  slug: string;
  thumbnailUrl: string;
  categorySlug: string;
  listPriceCents: number;
  unitPriceCents: number;
  discountPercent: number;
}

export interface ICheckout extends Document {
  buyerId: mongoose.Types.ObjectId;
  buyerName: string;
  buyerEmail: string;
  receiptNumber: string;
  items: ICheckoutItem[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "cancelled";
  paymentProvider: "demo" | "razorpay";
  paymentRef?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const checkoutItemSchema = new Schema<ICheckoutItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sellerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, default: "" },
    categorySlug: { type: String, default: "" },
    listPriceCents: { type: Number, required: true, min: 0 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 90 },
  },
  { _id: false }
);

const checkoutSchema = new Schema<ICheckout>(
  {
    buyerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    buyerName: { type: String, required: true, trim: true, maxlength: 100 },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    items: { type: [checkoutItemSchema], required: true, validate: [(items: unknown[]) => items.length > 0, "Checkout requires at least one product."] },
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
  },
  { timestamps: true }
);

checkoutSchema.index({ buyerId: 1, createdAt: -1 });
checkoutSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model<ICheckout>("Checkout", checkoutSchema);

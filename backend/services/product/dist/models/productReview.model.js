import mongoose, { Schema } from "mongoose";
const productReviewSchema = new Schema({
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    reviewerId: { type: Schema.Types.ObjectId, required: true, index: true },
    reviewerName: { type: String, required: true, trim: true, maxlength: 100 },
    title: { type: String, default: "", trim: true, maxlength: 120 },
    body: { type: String, default: "", trim: true, maxlength: 1000 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", trim: true, maxlength: 1000 },
    verifiedPurchase: { type: Boolean, default: false },
    demoOnly: { type: Boolean, default: false },
}, { timestamps: true });
productReviewSchema.index({ productId: 1, reviewerId: 1 }, { unique: true });
export default mongoose.model("ProductReview", productReviewSchema);

import mongoose, { Schema } from "mongoose";

interface IReviewPurchase extends mongoose.Document {
  productId: mongoose.Types.ObjectId;
  customerEmail: string;
  paymentStatus: string;
}

// Orders are stored by the order service in the same Mongo database.
const reviewPurchaseSchema = new Schema<IReviewPurchase>(
  {
    productId: Schema.Types.ObjectId,
    customerEmail: String,
    paymentStatus: String,
  },
  { strict: false, collection: "orders" }
);

export default mongoose.model<IReviewPurchase>("ReviewPurchase", reviewPurchaseSchema);

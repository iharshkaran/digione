import mongoose, { Schema } from "mongoose";
// Orders are stored by the order service in the same Mongo database.
const reviewPurchaseSchema = new Schema({
    productId: Schema.Types.ObjectId,
    customerEmail: String,
    paymentStatus: String,
}, { strict: false, collection: "orders" });
export default mongoose.model("ReviewPurchase", reviewPurchaseSchema);

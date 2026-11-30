// models/partnerPayment.model.ts

import mongoose, {
  Document,
  Schema,
} from "mongoose";


export interface IPartnerPayment
  extends Document {

  partnerId: mongoose.Types.ObjectId;

  partnerName: string;

  partnerEmail: string;

  amount: number;

  status:
    | "requested"
    | "pending"
    | "processing"
    | "success"
    | "failed";

  method?: "upi" | "bank";

  reference?: string;

  providerId?: string;

  processedAt?: Date;

  createdAt: Date;

  updatedAt: Date;
}


const partnerPaymentSchema =
  new Schema<IPartnerPayment>(
    {

      partnerId: {
        type: Schema.Types.ObjectId,
        required: true,
        index: true,
      },


      partnerName: {
        type: String,
        required: true,
        trim: true,
      },


      partnerEmail: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
      },


      amount: {
        type: Number,
        required: true,
        min: 0,
      },

      method: { type: String, enum: ["upi", "bank"] },

      reference: { type: String, default: "", trim: true, maxlength: 160 },

      providerId: { type: String, default: "", trim: true, maxlength: 100, index: true },

      processedAt: { type: Date, default: null },


      status: {
        type: String,
        enum: ["requested", "pending", "processing", "success", "failed"],
        default: "requested",
        index: true,
      },

    },
    {
      timestamps: true,
    }
  );

partnerPaymentSchema.index({ partnerId: 1, createdAt: -1 });


const PartnerPayment =
  mongoose.model<IPartnerPayment>(
    "PartnerPayment",
    partnerPaymentSchema
  );


export default PartnerPayment;

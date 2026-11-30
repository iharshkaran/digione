import mongoose, { Schema } from "mongoose";
const userSchema = new Schema({
    firebaseUid: {
        type: String,
    },
    passwordHash: { type: String, select: false },
    isEmailVerified: { type: Boolean, default: true, index: true },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    avatarUrl: { type: String, default: "", trim: true, maxlength: 2048 },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    role: {
        type: String,
        enum: ["buyer", "partner", "admin"],
        default: "buyer",
        index: true,
    },
    partnerProfile: {
        storeName: { type: String, default: "", trim: true, maxlength: 100 },
        slug: {
            type: String,
            unique: true,
            sparse: true,
            index: true,
        },
        bio: {
            type: String,
            default: "",
        },
        website: {
            type: String,
            default: "",
        },
        socialLinks: {
            youtube: {
                type: String,
                default: "",
            },
            instagram: {
                type: String,
                default: "",
            },
            linkedin: {
                type: String,
                default: "",
            },
            github: {
                type: String,
                default: "",
            },
        },
    },
    paymentDetails: {
        method: {
            type: String,
            enum: ["upi", "bank"],
            default: "upi",
        },
        upiId: {
            type: String,
            default: "",
        },
        accountHolderName: {
            type: String,
            default: "",
        },
        accountNumber: {
            type: String,
            default: "",
        },
        ifscCode: {
            type: String,
            default: "",
        },
    },
    totalSales: {
        type: Number,
        default: 0,
        min: 0,
    },
    totalRevenue: {
        type: Number,
        default: 0,
        min: 0,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
}, {
    timestamps: true,
});
// A partial unique index ignores missing/null Firebase IDs on email-only accounts.
userSchema.index({ firebaseUid: 1 }, {
    unique: true,
    partialFilterExpression: { firebaseUid: { $type: "string" } },
});
const User = mongoose.model("User", userSchema);
export default User;

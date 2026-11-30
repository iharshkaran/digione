import mongoose, { Document, Schema } from "mongoose";


// ===============================
// PRODUCT LINK INTERFACE
// ===============================

interface IProductLink {

    title: string;

    url: string;

    accessMode?: "view" | "download";

}

interface IProductFaq {
    question: string;
    answer: string;
}


// ===============================
// PRODUCT INTERFACE
// ===============================

export interface IProduct extends Document {

    partnerId: mongoose.Types.ObjectId;

    title: string;

    tagline?: string;

    slug: string;

    description: string;

    categorySlug?: string;
    tags?: string[];
    targetAudience?: string;
    seoTitle?: string;
    seoDescription?: string;
    priceCents?: number;
    discountPercent?: number;
    discountEndsAt?: Date;
    version?: string;
    file?: { name: string; url: string; size?: number; contentType?: string };
    screenshots?: { key: string; url: string }[];
    viewCount?: number;

    thumbnailUrl?: string;

    demoUrl?: string;

    previewImages?: string[];

    sampleDownloadUrl?: string;

    includedFiles?: string;
    fileFormats?: string;
    features?: string;
    compatibility?: string;
    setupInstructions?: string;
    faqs?: IProductFaq[];
    supportEmail?: string;
    updatesPolicy?: string;
    refundPolicy?: string;

    type:
    | "course"
    | "source-code"
    | "ebook"
    | "ui-kit"
    | "template"
    | "ai-prompt"
    | "software"
    | "other";


    price: number;


    links: IProductLink[];


    status:
    | "draft"
    | "published";


    totalSales: number;

    totalRevenue: number;


    createdAt: Date;

    updatedAt: Date;

}



// ===============================
// PRODUCT SCHEMA
// ===============================

const productSchema = new Schema<IProduct>(
{

    partnerId: {

        type: Schema.Types.ObjectId,

        ref: "User",

        required: true,

        index: true

    },


    title: {

        type: String,

        required: true,

        trim: true

    },

    tagline: { type: String, default: "", trim: true, maxlength: 160 },

    categorySlug: { type: String, default: "", trim: true, lowercase: true, index: true },

    tags: { type: [String], default: [], index: true },

    targetAudience: { type: String, default: "", trim: true, maxlength: 1000 },

    seoTitle: { type: String, default: "", trim: true, maxlength: 70 },

    seoDescription: { type: String, default: "", trim: true, maxlength: 180 },


    slug: {

        type: String,

        required: true,

        unique: true,

        lowercase: true,

        trim: true,

        index: true

    },


    description: {

        type: String,

        required: true,

        trim: true

    },

    thumbnailUrl: { type: String, default: "", trim: true },

    demoUrl: { type: String, default: "", trim: true },

    previewImages: { type: [String], default: [] },

    sampleDownloadUrl: { type: String, default: "", trim: true },

    includedFiles: { type: String, default: "", trim: true },
    fileFormats: { type: String, default: "", trim: true },
    features: { type: String, default: "", trim: true },
    compatibility: { type: String, default: "", trim: true },
    setupInstructions: { type: String, default: "", trim: true },
    faqs: [{ question: { type: String, trim: true }, answer: { type: String, trim: true } }],
    supportEmail: { type: String, default: "", trim: true, lowercase: true },
    updatesPolicy: { type: String, default: "", trim: true },
    refundPolicy: { type: String, default: "", trim: true },


    type: {

        type: String,

        enum: [
            "course",
            "source-code",
            "ebook",
            "ui-kit",
            "template",
            "ai-prompt",
            "software",
            "other"
        ],

        required: true,

        index: true

    },


    price: {

        type: Number,

        required: true,

        min: 0

    },

    // Facet/Digione prices are stored in paise. Legacy records keep `price` in rupees.
    priceCents: { type: Number, min: 0, max: 9_990_000 },

    discountPercent: { type: Number, min: 0, max: 90, default: 0 },

    discountEndsAt: { type: Date, default: null },

    version: { type: String, default: "1.0.0", trim: true, maxlength: 40 },

    file: {
        name: { type: String, default: "", trim: true },
        url: { type: String, default: "", trim: true },
        size: { type: Number, min: 0 },
        contentType: { type: String, default: "", trim: true },
    },

    screenshots: {
        type: [{ key: { type: String, trim: true }, url: { type: String, required: true, trim: true } }],
        default: [],
        validate: [(items: unknown[]) => items.length <= 8, "A product can have at most eight screenshots."],
    },

    viewCount: { type: Number, default: 0, min: 0 },




    links: [

        {

            title: {

                type: String,

                required: true,

                trim: true

            },


            url: {

                type: String,

                required: true,

                trim: true

            },

            accessMode: { type: String, enum: ["view", "download"], default: "view" }

        }

    ],


    status: {

        type: String,

        enum: [
            "draft",
            "published"
        ],

        default: "draft",

        index: true

    },


    totalSales: {

        type: Number,

        default: 0

    },


    totalRevenue: {

        type: Number,

        default: 0

    }


},
{
    timestamps:true
}

);



// ===============================
// MODEL
// ===============================

const Product = mongoose.model<IProduct>(
    "Product",
    productSchema
);


export default Product;

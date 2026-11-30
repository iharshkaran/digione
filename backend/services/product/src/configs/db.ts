import mongoose from "mongoose";
import Category, { DEFAULT_CATEGORIES } from "../models/category.model.js";


export const connectDb = async (): Promise<void> => {

    try {

        await mongoose.connect(process.env.MONGODB_URL!, {
            dbName: "Digione",
        });

        await Category.bulkWrite(
            DEFAULT_CATEGORIES.map((category) => ({
                updateOne: {
                    filter: { slug: category.slug },
                    update: { $set: { name: category.name, description: category.description, icon: category.icon, sortOrder: category.sortOrder, isActive: true } },
                    upsert: true,
                },
            })),
            { ordered: true }
        );

        console.log("MongoDB Connected");

    } catch (error) {

        console.error(
            "Error connecting to MongoDB:",
            error
        );

    
    }
};

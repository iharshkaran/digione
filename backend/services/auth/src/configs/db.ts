import mongoose from "mongoose";
import User from "../models/user.model.js";


export const connectDb = async (): Promise<void> => {

    try {

        await mongoose.connect(process.env.MONGODB_URL!, {
            dbName: "Digione",
            autoIndex: false,
        });

        // Replace the older unique/sparse Firebase UID index. It treats an
        // explicitly stored null as a value, so only one email-only user can
        // otherwise be inserted. The partial index enforces uniqueness only
        // for actual string UIDs.
        const indexes = await User.collection.indexes().catch(() => []);
        for (const index of indexes) {
            if (index.key?.firebaseUid !== 1) continue;
            const hasStringOnlyFilter = (index.partialFilterExpression as { firebaseUid?: { $type?: string } } | undefined)?.firebaseUid?.$type === "string";
            if (!hasStringOnlyFilter && index.name && index.name !== "_id_") {
                await User.collection.dropIndex(index.name);
            }
        }
        await User.createIndexes();

        console.log("MongoDB Connected");

    } catch (error) {

        console.error(
            "Error connecting to MongoDB:",
            error
        );
        throw error;
    
    }
};

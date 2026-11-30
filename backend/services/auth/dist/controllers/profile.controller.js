import User from "../models/user.model.js";
import redis from "../../../../shared/redis/redis.js";
const userIdOf = (req) => String(req.headers["x-user-id"] ?? "");
const slugify = (value) => value.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 50);
function serializeProfile(user) {
    const payment = user.paymentDetails ?? {};
    const accountNumber = String(payment.accountNumber ?? "");
    return {
        id: String(user._id),
        userId: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.avatarUrl || null,
        avatarUrl: user.avatarUrl || null,
        createdAt: user.createdAt,
        isActive: user.isActive,
        partnerProfile: user.partnerProfile ? {
            storeName: user.partnerProfile.storeName || "",
            slug: user.partnerProfile.slug || "",
            bio: user.partnerProfile.bio || "",
            website: user.partnerProfile.website || "",
            socialLinks: user.partnerProfile.socialLinks || {},
        } : null,
        paymentDetails: {
            method: payment.method || "upi",
            upiId: payment.upiId || "",
            accountHolderName: payment.accountHolderName || "",
            accountNumberMasked: accountNumber ? `••••${accountNumber.slice(-4)}` : "",
            hasBankAccount: Boolean(accountNumber),
            ifscCode: payment.ifscCode ? `${String(payment.ifscCode).slice(0, 4)}••••` : "",
        },
        totalSales: Number(user.totalSales ?? 0),
        totalRevenue: Number(user.totalRevenue ?? 0),
    };
}
export async function getOwnProfile(req, res) {
    const userId = userIdOf(req);
    if (!userId)
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const user = await User.findById(userId).select("name email role avatarUrl partnerProfile paymentDetails totalSales totalRevenue isActive createdAt").lean();
        if (!user)
            return res.status(404).json({ message: "Account not found." });
        return res.json({ user: serializeProfile(user) });
    }
    catch (error) {
        console.error("Profile read failed:", error);
        return res.status(500).json({ message: "Could not load your account." });
    }
}
export async function updateOwnProfile(req, res) {
    const userId = userIdOf(req);
    if (!userId)
        return res.status(401).json({ message: "Unauthorized." });
    try {
        const user = await User.findById(userId);
        if (!user)
            return res.status(404).json({ message: "Account not found." });
        const body = req.body ?? {};
        if (body.name !== undefined) {
            const name = String(body.name).trim();
            if (name.length < 2 || name.length > 80)
                return res.status(400).json({ message: "Name must contain 2–80 characters." });
            user.name = name;
        }
        if (body.avatarUrl !== undefined) {
            const avatarUrl = String(body.avatarUrl).trim();
            if (avatarUrl && !/^https:\/\//i.test(avatarUrl))
                return res.status(400).json({ message: "Avatar URL must use HTTPS." });
            user.avatarUrl = avatarUrl;
        }
        const partnerInput = body.partnerProfile ?? (body.storeName !== undefined || body.bio !== undefined ? body : undefined);
        if (body.becomeSeller) {
            const storeName = String(partnerInput?.storeName ?? user.partnerProfile?.storeName ?? user.name).trim();
            if (storeName.length < 2 || storeName.length > 100)
                return res.status(400).json({ message: "Store name must contain 2–100 characters." });
            const slug = user.partnerProfile?.slug || slugify(String(partnerInput?.slug ?? storeName));
            user.role = "partner";
            user.set("partnerProfile.storeName", storeName);
            user.set("partnerProfile.slug", slug);
            user.set("partnerProfile.bio", String(partnerInput?.bio ?? user.partnerProfile?.bio ?? "").trim().slice(0, 500));
        }
        else if (partnerInput && user.role === "partner") {
            const current = user.partnerProfile ?? {};
            const requestedSlug = String(partnerInput.slug ?? current.slug ?? "").trim().toLowerCase();
            const storeName = String(partnerInput.storeName ?? current.storeName ?? user.name).trim();
            if (storeName.length < 2 || storeName.length > 100)
                return res.status(400).json({ message: "Store name must contain 2–100 characters." });
            if (requestedSlug && requestedSlug !== current.slug) {
                const conflict = await User.exists({ "partnerProfile.slug": requestedSlug, _id: { $ne: user._id } });
                if (conflict)
                    return res.status(409).json({ message: "That creator URL is already in use." });
            }
            user.set("partnerProfile.storeName", storeName);
            user.set("partnerProfile.slug", requestedSlug || slugify(storeName));
            if (partnerInput.bio !== undefined)
                user.set("partnerProfile.bio", String(partnerInput.bio).trim().slice(0, 500));
            if (partnerInput.website !== undefined)
                user.set("partnerProfile.website", String(partnerInput.website).trim().slice(0, 300));
            for (const [key, value] of Object.entries(partnerInput.socialLinks ?? {})) {
                if (["youtube", "instagram", "linkedin", "github"].includes(key)) {
                    user.set(`partnerProfile.socialLinks.${key}`, String(value ?? "").trim().slice(0, 300));
                }
            }
        }
        if (body.paymentDetails) {
            if (user.role !== "partner")
                return res.status(403).json({ message: "Open your seller studio before saving payout details." });
            const input = body.paymentDetails;
            const current = user.paymentDetails ?? {};
            const method = input.method ?? current.method ?? "upi";
            if (!["upi", "bank"].includes(method))
                return res.status(400).json({ message: "Choose UPI or bank transfer." });
            const accountNumber = String(input.accountNumber ?? "").trim();
            const ifscCode = String(input.ifscCode ?? "").trim().toUpperCase();
            const upiId = String(input.upiId ?? current.upiId ?? "").trim();
            if (method === "upi" && upiId && !/^[\w.\-]{2,256}@[\w.-]{2,64}$/.test(upiId))
                return res.status(400).json({ message: "Enter a valid UPI ID." });
            if (accountNumber && !/^\d{8,20}$/.test(accountNumber))
                return res.status(400).json({ message: "Bank account number must contain 8–20 digits." });
            if (ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode))
                return res.status(400).json({ message: "Enter a valid IFSC code." });
            user.paymentDetails = {
                method,
                upiId,
                accountHolderName: String(input.accountHolderName ?? current.accountHolderName ?? "").trim().slice(0, 100),
                accountNumber: accountNumber || current.accountNumber || "",
                ifscCode: ifscCode || current.ifscCode || "",
            };
        }
        await user.save();
        const sessionId = req.cookies?.session;
        if (sessionId) {
            const sessionKey = `session:${sessionId}`;
            const session = await redis.get(sessionKey);
            if (session) {
                await redis.set(sessionKey, JSON.stringify({ ...JSON.parse(session), name: user.name, email: user.email, role: user.role }), "EX", 60 * 60 * 24 * 7);
            }
        }
        return res.json({ user: serializeProfile(user.toObject()) });
    }
    catch (error) {
        if (error?.code === 11000)
            return res.status(409).json({ message: "That creator URL is already in use." });
        console.error("Profile update failed:", error?.stack ?? error);
        return res.status(500).json({ message: "Could not save your account changes." });
    }
}

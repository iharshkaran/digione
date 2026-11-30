import { createHash, randomBytes, randomInt, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import User from "../models/user.model.js";
import redis from "../../../../shared/redis/redis.js";
const scrypt = promisify(scryptCallback);
const digest = (value) => createHash("sha256").update(value).digest("hex");
const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:5173";
async function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");
    const key = (await scrypt(password, salt, 64));
    return `${salt}:${key.toString("hex")}`;
}
async function verifyPassword(password, stored) {
    const [salt, expectedHex] = stored.split(":");
    if (!salt || !expectedHex)
        return false;
    const expected = Buffer.from(expectedHex, "hex");
    const actual = (await scrypt(password, salt, expected.length));
    return expected.length === actual.length && timingSafeEqual(expected, actual);
}
async function sendBrevoEmail(to, subject, htmlContent) {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL;
    if (!apiKey || !senderEmail)
        throw new Error("Brevo is not configured. Set BREVO_API_KEY and BREVO_SENDER_EMAIL.");
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
            sender: { email: senderEmail, name: process.env.BREVO_SENDER_NAME ?? "Digione" },
            to: [{ email: to }], subject, htmlContent,
        }),
    });
    if (!response.ok)
        throw new Error(`Brevo email request failed (${response.status}).`);
}
function setSessionCookie(res, sessionId) {
    res.cookie("session", sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
}
export async function registerWithEmail(req, res) {
    try {
        const name = String(req.body.name ?? "").trim();
        const email = String(req.body.email ?? "").trim().toLowerCase();
        const password = String(req.body.password ?? "");
        if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
            return res.status(400).json({ success: false, message: "Enter your name, a valid email, and a password with at least 8 characters." });
        }
        const existing = await User.findOne({ email });
        if (existing)
            return res.status(409).json({ success: false, message: "An account with this email already exists. Try signing in." });
        const user = await User.create({ name, email, passwordHash: await hashPassword(password), isEmailVerified: false });
        const otp = String(randomInt(0, 1_000_000)).padStart(6, "0");
        await redis.set(`email-verification:${digest(email)}:${digest(otp)}`, String(user._id), "EX", 10 * 60);
        await sendBrevoEmail(email, "Your Digione verification code", `<p>Hi ${name.replace(/[&<>"']/g, "")},</p><p>Your email verification code is:</p><p style="font-size:30px;font-weight:700;letter-spacing:8px">${otp}</p><p>This code expires in 10 minutes.</p>`);
        return res.status(201).json({ success: true, message: "Verification code sent. Check your inbox." });
    }
    catch (error) {
        console.error("Email registration failed:", error);
        return res.status(500).json({ success: false, message: error instanceof Error ? error.message : "Could not create account." });
    }
}
export async function verifyEmail(req, res) {
    try {
        const email = String(req.body.email ?? "").trim().toLowerCase();
        const otp = String(req.body.otp ?? "").trim();
        if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(otp))
            return res.status(400).json({ success: false, message: "Enter the email and 6-digit verification code." });
        const key = `email-verification:${digest(email)}:${digest(otp)}`;
        const userId = await redis.get(key);
        if (!userId)
            return res.status(400).json({ success: false, message: "Verification link is invalid or expired." });
        const user = await User.findByIdAndUpdate(userId, { isEmailVerified: true }, { new: true });
        await redis.del(key);
        return res.json({ success: true, message: "Email verified. You can now sign in.", user: user ? { name: user.name, email: user.email } : null });
    }
    catch (error) {
        console.error("Email verification failed:", error);
        return res.status(500).json({ success: false, message: "Could not verify email." });
    }
}
export async function loginWithEmail(req, res) {
    try {
        const email = String(req.body.email ?? "").trim().toLowerCase();
        const password = String(req.body.password ?? "");
        const user = await User.findOne({ email }).select("+passwordHash");
        if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
            return res.status(401).json({ success: false, message: "Email or password is incorrect." });
        }
        if (!user.isEmailVerified)
            return res.status(403).json({ success: false, message: "Please verify your email before signing in." });
        if (!user.isActive)
            return res.status(403).json({ success: false, message: "This account is deactivated." });
        const sessionId = randomBytes(32).toString("hex");
        await redis.set(`session:${sessionId}`, JSON.stringify({ userId: user._id, name: user.name, email: user.email, role: user.role }), "EX", 60 * 60 * 24 * 7);
        setSessionCookie(res, sessionId);
        return res.json({ success: true, user: user.toObject({ transform: (_doc, ret) => { delete ret.passwordHash; return ret; } }) });
    }
    catch (error) {
        console.error("Email login failed:", error);
        return res.status(500).json({ success: false, message: "Could not sign in." });
    }
}
export async function requestPasswordReset(req, res) {
    try {
        const email = String(req.body.email ?? "").trim().toLowerCase();
        const user = await User.findOne({ email, passwordHash: { $exists: true } });
        // Same response whether or not the account exists, to avoid email enumeration.
        if (user) {
            const token = randomBytes(32).toString("hex");
            await redis.set(`password-reset:${digest(token)}`, String(user._id), "EX", 30 * 60);
            const link = `${frontendUrl}/reset-password?token=${token}`;
            await sendBrevoEmail(email, "Reset your Digione password", `<p>Use this link to choose a new password:</p><p><a href="${link}">Reset password</a></p><p>This link expires in 30 minutes. If you did not request this, ignore this email.</p>`);
        }
        return res.json({ success: true, message: "If an account exists for that email, a reset link has been sent." });
    }
    catch (error) {
        console.error("Password reset request failed:", error);
        return res.status(500).json({ success: false, message: "Could not send password reset email." });
    }
}
export async function resetPassword(req, res) {
    try {
        const token = String(req.body.token ?? "");
        const password = String(req.body.password ?? "");
        if (password.length < 8)
            return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
        const key = `password-reset:${digest(token)}`;
        const userId = token ? await redis.get(key) : null;
        if (!userId)
            return res.status(400).json({ success: false, message: "Reset link is invalid or expired." });
        const passwordHash = await hashPassword(password);
        await User.findByIdAndUpdate(userId, { passwordHash });
        await redis.del(key);
        return res.json({ success: true, message: "Password updated. You can now sign in." });
    }
    catch (error) {
        console.error("Password reset failed:", error);
        return res.status(500).json({ success: false, message: "Could not reset password." });
    }
}
async function getSessionUserId(req) {
    const sessionId = req.cookies?.session;
    if (!sessionId)
        return null;
    const session = await redis.get(`session:${sessionId}`);
    return session ? JSON.parse(session).userId : null;
}
export async function deactivateOwnAccount(req, res) {
    try {
        const userId = await getSessionUserId(req);
        if (!userId)
            return res.status(401).json({ success: false, message: "Unauthorized." });
        await User.findByIdAndUpdate(userId, { isActive: false });
        await redis.set(`account:disabled:${userId}`, "1", "EX", 60 * 60 * 24 * 30);
        const sessionId = req.cookies?.session;
        if (sessionId)
            await redis.del(`session:${sessionId}`);
        res.clearCookie("session", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" });
        await redis.del(`partner:${userId}`);
        return res.json({ success: true, message: "Account deactivated." });
    }
    catch (error) {
        console.error("Account deactivation failed:", error);
        return res.status(500).json({ success: false, message: "Could not deactivate account." });
    }
}
export async function deleteOwnAccount(req, res) {
    try {
        const userId = await getSessionUserId(req);
        if (!userId)
            return res.status(401).json({ success: false, message: "Unauthorized." });
        await User.findByIdAndDelete(userId);
        await redis.set(`account:disabled:${userId}`, "1", "EX", 60 * 60 * 24 * 30);
        const sessionId = req.cookies?.session;
        if (sessionId)
            await redis.del(`session:${sessionId}`);
        res.clearCookie("session", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" });
        await redis.del(`partner:${userId}`);
        return res.json({ success: true, message: "Account deleted." });
    }
    catch (error) {
        console.error("Account deletion failed:", error);
        return res.status(500).json({ success: false, message: "Could not delete account." });
    }
}

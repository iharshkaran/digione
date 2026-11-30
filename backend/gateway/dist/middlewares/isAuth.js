import redis from "../../../shared/redis/redis.js";
export const isAuth = async (req, res, next) => {
    try {
        const sessionId = req.cookies?.session;
        if (!sessionId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
        }
        const session = await redis.get(`session:${sessionId}`);
        if (!session) {
            return res.status(401).json({
                success: false,
                message: "Session Expired"
            });
        }
        req.user = JSON.parse(session);
        if (await redis.get(`account:disabled:${req.user.userId}`)) {
            await redis.del(`session:${sessionId}`);
            return res.status(403).json({ success: false, message: "This account is deactivated." });
        }
        next();
    }
    catch (error) {
        const message = error instanceof Error
            ? error.message
            : "Authentication failed";
        return res.status(500).json({
            success: false,
            message
        });
    }
};
export const optionalAuth = async (req, _res, next) => {
    const sessionId = req.cookies?.session;
    if (!sessionId)
        return next();
    try {
        const session = await redis.get(`session:${sessionId}`);
        if (session)
            req.user = JSON.parse(session);
    }
    catch (error) {
        console.error("Optional session lookup failed:", error);
    }
    next();
};

import express, { type RequestHandler } from "express";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import proxy from "express-http-proxy";
import { isAuth, optionalAuth } from "./middlewares/isAuth.js";
import { proxyWithHeaders } from "./configs/proxyWithHeaders.js";
import { rateLimiter } from "./middlewares/rateLimiter.js";


dotenv.config();


const app = express();
const orderServiceUrl = process.env.ORDER_SERVICE_URL as string;

const requireRole = (role: string): RequestHandler => (req, res, next) => {
    if (req.user?.role !== role) {
        return res.status(403).json({ success: false, message: "Forbidden" });
    }
    next();
};


app.use(
    cors({
        origin: process.env.FRONTEND_URL,
        credentials:true
    })
);


app.post("/api/payments/razorpay/webhook", express.raw({ type: "application/json" }), proxy(orderServiceUrl, {
    proxyReqPathResolver: () => "/marketplace/razorpay/webhook",
    proxyReqBodyDecorator: (body, req) => (req as express.Request).body,
}));
app.post("/api/payments/razorpayx/webhook", express.raw({ type: "application/json" }), proxy(orderServiceUrl, {
    proxyReqPathResolver: () => "/marketplace/razorpayx/webhook",
    proxyReqBodyDecorator: (body, req) => (req as express.Request).body,
}));

app.use(express.json());

app.use(cookieParser());

app.use(morgan("dev"));
app.use(rateLimiter);


app.get("/",(_req,res)=>{

    res.json({
        success:true,
        message:"Sellora API Gateway Running"
    });

});

app.patch("/api/auth/partner/:partnerId/toggle-status", isAuth, requireRole("admin"), proxyWithHeaders(process.env.AUTH_SERVICE_URL as string, undefined, (req) => req.originalUrl.replace(/^\/api\/auth/, "")));
app.patch("/api/auth/partner/:partnerId/reset-revenue", isAuth, requireRole("admin"), proxyWithHeaders(process.env.AUTH_SERVICE_URL as string, undefined, (req) => req.originalUrl.replace(/^\/api\/auth/, "")));
app.use("/api/auth",proxy(process.env.AUTH_SERVICE_URL as string))
app.use("/api/product",isAuth,proxyWithHeaders(process.env.PRODUCT_SERVICE_URL as string))
app.use("/api/publicProduct",proxy(process.env.PRODUCT_SERVICE_URL as string))
const productServiceUrl = process.env.PRODUCT_SERVICE_URL as string;
const productPublicProxy = (suffix: string) => proxyWithHeaders(productServiceUrl, `/marketplace/${suffix}`);
const productPrivateProxy = (suffix: string, limit?: string) => proxyWithHeaders(productServiceUrl, `/marketplace/${suffix}`, undefined, limit);
const orderServiceProxy = (suffix: string) => proxyWithHeaders(orderServiceUrl, `/marketplace/${suffix}`);

app.use("/api/me", isAuth, proxyWithHeaders(process.env.AUTH_SERVICE_URL as string, "/me"));
app.post("/api/products/:productId/claim", isAuth, proxyWithHeaders(orderServiceUrl, undefined, (req) => `/marketplace/products/${req.params.productId}/claim`));
app.use("/api/products", optionalAuth, productPublicProxy("products"));
app.use("/api/categories", productPublicProxy("categories"));
app.use("/api/stats", productPublicProxy("stats"));
app.use("/api/sellers", productPublicProxy("sellers"));
app.use("/api/wishlist", isAuth, productPrivateProxy("wishlist"));
app.use("/api/library", isAuth, productPrivateProxy("library"));
app.use("/api/downloads", isAuth, productPrivateProxy("downloads"));
app.use("/api/seller", isAuth, productPrivateProxy("seller"));
app.get("/api/admin/overview", isAuth, requireRole("admin"), productPrivateProxy("admin/overview"));
// Product file uploads can be up to 25 MB; the proxy's default request limit is only 1 MB.
app.use("/api/uploads", isAuth, productPrivateProxy("uploads", "30mb"));
app.get("/api/payments/config", proxy(orderServiceUrl, { proxyReqPathResolver: () => "/marketplace/payments/config" }));
app.use("/api/checkout", isAuth, orderServiceProxy("checkout"));
app.use("/api/orders", isAuth, orderServiceProxy("orders"));
const orderRouter = express.Router();
const publicOrderProxy = proxy(orderServiceUrl);
const authenticatedOrderProxy = proxyWithHeaders(orderServiceUrl);
orderRouter.post("/create",publicOrderProxy);
orderRouter.post("/verify",publicOrderProxy);
orderRouter.get("/mine",isAuth,authenticatedOrderProxy);
orderRouter.get("/partner",isAuth,requireRole("partner"),authenticatedOrderProxy);
orderRouter.get("/all",isAuth,requireRole("admin"),authenticatedOrderProxy);
orderRouter.post("/pay-partner",isAuth,requireRole("admin"),authenticatedOrderProxy);
orderRouter.get("/partner-payments",isAuth,requireRole("admin"),authenticatedOrderProxy);
orderRouter.get("/payouts",isAuth,requireRole("partner"),authenticatedOrderProxy);
orderRouter.post("/payouts",isAuth,requireRole("partner"),authenticatedOrderProxy);
orderRouter.post("/partner-payments/:paymentId/send",isAuth,requireRole("admin"),authenticatedOrderProxy);
app.use("/api/order",orderRouter)
app.use("/api/ai",optionalAuth,proxyWithHeaders(process.env.AI_SERVICE_URL as string))


const PORT = process.env.PORT || 8000;


app.listen(PORT,()=>{

    console.log(
        `Gateway running on port ${PORT}`
    );

});

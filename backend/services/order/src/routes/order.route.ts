import {
    createOrder,
    getBuyerOrders,
    getAllOrders,
    getPartnerOrders,
    getAllPartnerPayments,
    payPartner,
    requestPartnerPayout,
    getOwnPartnerPayouts,
    sendPartnerPayout,
    verifyPayment
} from "../controllers/order.controller.js";
import express from "express"
import {
    claimFreeProduct,
    createCheckout,
    getAdminOrders,
    getBuyerCheckouts,
    getCheckoutReceipt,
    getPaymentConfig,
    payDemoCheckout,
    createRazorpayOrder,
    verifyRazorpayPayment,
} from "../controllers/checkout.controller.js";

const orderRouter = express.Router()
orderRouter.get("/marketplace/payments/config", getPaymentConfig);
orderRouter.post("/marketplace/checkout", createCheckout);
orderRouter.post("/marketplace/checkout/:orderId/pay", createRazorpayOrder);
orderRouter.post("/marketplace/checkout/:orderId/demo-pay", payDemoCheckout);
orderRouter.post("/marketplace/checkout/:orderId/verify", verifyRazorpayPayment);
orderRouter.get("/marketplace/orders", getBuyerCheckouts);
orderRouter.get("/marketplace/orders/:orderId", getCheckoutReceipt);
orderRouter.post("/marketplace/products/:productId/claim", claimFreeProduct);
orderRouter.get("/marketplace/admin/orders", getAdminOrders);
orderRouter.post(
    "/create",
    createOrder
);


orderRouter.post(
    "/verify",
    verifyPayment
);


orderRouter.get(
    "/mine",
    getBuyerOrders
);

orderRouter.get(
    "/partner",
    getPartnerOrders
);

orderRouter.get(
    "/all",
    getAllOrders
);

orderRouter.post(
    "/pay-partner",
    payPartner
);

orderRouter.get(
    "/partner-payments",
    getAllPartnerPayments
);
orderRouter.get("/payouts", getOwnPartnerPayouts);
orderRouter.post("/payouts", requestPartnerPayout);
orderRouter.post("/partner-payments/:paymentId/send", sendPartnerPayout);
export default orderRouter

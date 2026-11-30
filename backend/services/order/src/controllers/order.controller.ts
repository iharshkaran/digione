import { Request, Response } from "express";
import mongoose from "mongoose";
import { createHmac, timingSafeEqual } from "node:crypto";
import axios from "axios";
import Order from "../models/order.model.js";
import razorpay from "../configs/razorpay.js";
import { emailQueue } from "../configs/email.queue.js";
import redis from "../../../../shared/redis/redis.js"
import PartnerPayment from "../models/partnerPayment.model.js";

interface CreateOrderRequest {

    productId: string;

    partnerId: string;

    amount: number;

    customerName: string;

    customerEmail: string;

    partnerEmail: string;

    productTitle: string;


    links:{
        title:string;
        url:string;
        accessMode?: "view" | "download";
    }[];

}



// ==========================================
// CREATE ORDER
// ==========================================

export const createOrder = async (
    req: Request<{}, {}, CreateOrderRequest>,
    res: Response
) => {

    try {

        const {
            productId,
            partnerId,
            amount,
            customerName,
            customerEmail,
            partnerEmail,
            productTitle,
            links

        } = req.body;



        if(
            !productId ||
            !partnerId ||
            !amount ||
            !customerName ||
            !customerEmail ||
            !partnerEmail ||
            !productTitle ||
            !links
        ){

            return res.status(400).json({

                success:false,

                message:
                "All fields are required"

            });

        }



        const razorpayOrder =
        await razorpay.orders.create({

            amount:
            amount * 100,

            currency:"INR",

            receipt:
            `receipt_${Date.now()}`

        });



        const order =
        await Order.create({

            productId,

            partnerId,


            productTitle,


            productPrice:
            amount,


            customerName,

            customerEmail,


            partnerEmail,


            links,



            razorpayOrderId:
            razorpayOrder.id,


            paymentStatus:
            "pending",


            partnerAmount:
            amount * 0.95,


            adminAmount:
            amount * 0.05

        });

        await redis.del("orders:all")



        return res.status(201).json({

            success:true,

            message:
            "Order created successfully",


            orderId:
            order._id,


            razorpayOrderId:
            razorpayOrder.id,


            amount,


            key:
            process.env.RAZORPAY_KEY_ID

        });


    }
    catch(error){

        console.log(
            "Create order error",
            error
        );


        return res.status(500).json({

            success:false,

            message:
            "Failed to create order"

        });

    }

};





interface VerifyPaymentRequest {

    razorpay_order_id: string;

    razorpay_payment_id: string;

    razorpay_signature: string;

}



// ==========================================
// VERIFY RAZORPAY PAYMENT
// ==========================================

export const verifyPayment = async (
    req: Request<{}, {}, VerifyPaymentRequest>,
    res: Response
) => {

    try {


        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature

        } = req.body;



        if (
            !razorpay_order_id ||
            !razorpay_payment_id ||
            !razorpay_signature
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Payment details missing"

            });

        }



        // ======================================
        // VERIFY SIGNATURE
        // ======================================


        const generatedSignature = createHmac(
            "sha256",
            process.env.RAZORPAY_KEY_SECRET!
        )
            .update(
                razorpay_order_id + "|" + razorpay_payment_id
            )
            .digest("hex");





        if (
            generatedSignature !==
            razorpay_signature
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Payment verification failed"

            });

        }




        // ======================================
        // FIND ORDER
        // ======================================


        const order =
            await Order.findOne({

                razorpayOrderId:
                    razorpay_order_id

            });



        if (!order) {

            return res.status(404).json({

                success: false,

                message:
                    "Order not found"

            });

        }





        // ======================================
        // UPDATE ORDER
        // ======================================


        order.paymentStatus =
            "success";


        order.razorpayPaymentId =
            razorpay_payment_id;


        await order.save();











        // ======================================
        // ADD EMAIL JOB (NEXT STEP)
        // ======================================

       await emailQueue.add(
    "payment-success",
    {

        customerName:
        order.customerName,


        customerEmail:
        order.customerEmail,


        partnerEmail:
        order.partnerEmail,


        productTitle:
        order.productTitle,


        amount:
        order.productPrice,


        links:
        order.links

    }
);





        return res.status(200).json({

            success: true,

            message:
                "Payment verified successfully",

            order

        });



    }
    catch (error) {


        console.log(
            "Verify payment error",
            error
        );


        return res.status(500).json({

            success: false,

            message:
                "Payment verification failed"

        });


    }

};


export const getBuyerOrders = async (
    req: Request,
    res: Response
) => {
    try {
        const email = String(req.headers["x-user-email"] ?? "").trim().toLowerCase();
        if (!email) return res.status(401).json({ success: false, message: "Unauthorized" });

        const orders = await Order.find({ customerEmail: email })
            .select("_id productId partnerId productTitle productPrice paymentStatus createdAt links")
            .sort({ createdAt: -1 })
            .lean();

        const buyerOrders = orders.map((order) => ({
            ...order,
            // Only paid orders can reveal digital access links.
            links: order.paymentStatus === "success" ? order.links : [],
        }));

        return res.status(200).json({ success: true, orders: buyerOrders });
    } catch (error) {
        console.error("Get buyer orders error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch your orders" });
    }
};

export const getPartnerOrders = async (
    req: Request,
    res: Response
) => {
    try {
        const partnerId = String(req.headers["x-user-id"] ?? "");
        if (!mongoose.isValidObjectId(partnerId)) return res.status(401).json({ success: false, message: "Unauthorized" });

        const orders = await Order.find({ partnerId })
            .select("_id productId partnerId productTitle productPrice customerName paymentStatus partnerAmount adminAmount createdAt")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({ success: true, orders });
    } catch (error) {
        console.error("Get partner orders error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch seller orders" });
    }
};

export const getAllOrders = async (
    req: Request,
    res: Response
) => {

    try {

        const cacheKey = "orders:all";


        // ======================================
        // CHECK REDIS
        // ======================================

        const cachedOrders =
            await redis.get(cacheKey);


        if (cachedOrders) {

            return res.status(200).json({

                success: true,

                source: "redis",

                orders: JSON.parse(cachedOrders)

            });

        }


        // ======================================
        // GET ALL ORDERS FROM DATABASE
        // ======================================

        const orders = await Order
            .find()
            .select(
                "_id productId partnerId productTitle productPrice customerName customerEmail partnerEmail paymentStatus partnerAmount adminAmount createdAt"
            )
            .sort({
                createdAt: -1
            })
            .lean();


        // ======================================
        // SAVE IN REDIS
        // ======================================

        await redis.set(
            cacheKey,
            JSON.stringify(orders),
            "EX",
            600
        );


        return res.status(200).json({

            success: true,

            source: "database",

            orders

        });

    }
    catch (error) {

        console.log(
            "Get all orders error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Failed to fetch orders"

        });

    }

};


// ==========================================
// PAY PARTNER
// ==========================================

export const payPartner = async (
    req: Request,
    res: Response
) => {
    return res.status(410).json({ success: false, message: "Use the seller payout request and RazorpayX transfer flow." });
};

const safePayment = (payment: any) => ({
  id: String(payment._id), amount: payment.amount, status: payment.status, method: payment.method,
  reference: payment.reference || "", createdAt: payment.createdAt, processedAt: payment.processedAt,
});

export async function getOwnPartnerPayouts(req: Request, res: Response) {
  const partnerId = String(req.headers["x-user-id"] ?? "");
  if (!mongoose.isValidObjectId(partnerId)) return res.status(401).json({ success: false, message: "Sign in as a seller to view payouts." });
  const payments = await PartnerPayment.find({ partnerId }).sort({ createdAt: -1 }).limit(50).lean();
  const user = await mongoose.connection.collection("users").findOne({ _id: new mongoose.Types.ObjectId(partnerId) }, { projection: { totalRevenue: 1 } });
  const reserved = await PartnerPayment.aggregate([{ $match: { partnerId: new mongoose.Types.ObjectId(partnerId), status: { $in: ["requested", "pending", "processing", "success"] } } }, { $group: { _id: null, amount: { $sum: "$amount" } } }]);
  const available = Math.max(0, Number(user?.totalRevenue ?? 0) - Number(reserved[0]?.amount ?? 0));
  return res.json({ payouts: payments.map(safePayment), availableAmount: Math.round(available * 100) / 100, minimumAmount: 100 });
}

export async function requestPartnerPayout(req: Request, res: Response) {
  try {
    const partnerId = String(req.headers["x-user-id"] ?? "");
    if (!mongoose.isValidObjectId(partnerId)) return res.status(401).json({ success: false, message: "Sign in as a seller to request a payout." });
    const user = await mongoose.connection.collection("users").findOne({ _id: new mongoose.Types.ObjectId(partnerId), role: "partner", isActive: { $ne: false } });
    if (!user) return res.status(403).json({ success: false, message: "An active seller account is required." });
    const amount = Math.round(Number(req.body?.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount < 100) return res.status(400).json({ success: false, message: "The minimum payout request is ₹100." });
    const details = user.paymentDetails ?? {};
    const method = details.method === "bank" ? "bank" : "upi";
    if (method === "upi" ? !details.upiId : !(details.accountHolderName && details.accountNumber && details.ifscCode)) {
      return res.status(400).json({ success: false, message: "Add valid UPI or bank payout details in Seller settings first." });
    }
    const previous = await PartnerPayment.aggregate([{ $match: { partnerId: user._id, status: { $in: ["requested", "pending", "processing", "success"] } } }, { $group: { _id: null, amount: { $sum: "$amount" } } }]);
    const available = Math.max(0, Number(user.totalRevenue ?? 0) - Number(previous[0]?.amount ?? 0));
    if (amount > available) return res.status(400).json({ success: false, message: `Requested amount is above your available balance of ₹${available.toFixed(2)}.` });
    const payment = await PartnerPayment.create({ partnerId: user._id, partnerName: user.partnerProfile?.storeName || user.name || "Creator", partnerEmail: user.email, amount, method, status: "requested" });
    await redis.del("partnerPayments:all");
    return res.status(201).json({ success: true, message: "Payout request sent for admin review.", payout: safePayment(payment) });
  } catch (error) {
    console.error("Payout request failed:", error);
    return res.status(500).json({ success: false, message: "Could not request a payout." });
  }
}

export async function sendPartnerPayout(req: Request, res: Response) {
  try {
    if (String(req.headers["x-user-role"] ?? "") !== "admin") return res.status(403).json({ success: false, message: "Admin access is required." });
    const keyId = process.env.RAZORPAYX_KEY_ID;
    const keySecret = process.env.RAZORPAYX_KEY_SECRET;
    const accountNumber = process.env.RAZORPAYX_ACCOUNT_NUMBER;
    if (!keyId || !keySecret || !accountNumber) return res.status(503).json({ success: false, message: "RazorpayX payouts are not configured. Set RAZORPAYX_KEY_ID, RAZORPAYX_KEY_SECRET and RAZORPAYX_ACCOUNT_NUMBER." });
    const payment = await PartnerPayment.findById(req.params.paymentId);
    if (!payment) return res.status(404).json({ success: false, message: "Payout request not found." });
    if (!['requested', 'pending'].includes(payment.status)) return res.status(409).json({ success: false, message: `This payout is already ${payment.status}. Request a new payout if the previous transfer failed.` });
    const user: any = await mongoose.connection.collection("users").findOne({ _id: payment.partnerId }, { projection: { paymentDetails: 1, partnerProfile: 1, name: 1, email: 1 } });
    const details = user?.paymentDetails ?? {};
    const method = details.method === "bank" ? "bank" : "upi";
    const name = details.accountHolderName || user?.partnerProfile?.storeName || user?.name || "Digione creator";
    const fundAccount = method === "upi"
      ? { account_type: "vpa", vpa: { address: details.upiId }, contact: { name, email: user.email, type: "vendor", reference_id: `digione-${payment.partnerId}`.slice(0, 40) } }
      : { account_type: "bank_account", bank_account: { name, ifsc: details.ifscCode, account_number: details.accountNumber }, contact: { name, email: user.email, type: "vendor", reference_id: `digione-${payment.partnerId}`.slice(0, 40) } };
    const payout = await axios.post("https://api.razorpay.com/v1/payouts", {
      account_number: accountNumber, amount: Math.round(payment.amount * 100), currency: "INR", mode: method === "upi" ? "UPI" : "IMPS", purpose: "payout",
      fund_account: fundAccount, queue_if_low_balance: true, reference_id: `dgn-${payment.id}`.slice(0, 40), narration: "Digione creator payout".slice(0, 30),
    }, { auth: { username: keyId, password: keySecret }, headers: { "X-Payout-Idempotency": `digione-${payment.id}` } });
    const state = String(payout.data?.status ?? "").toLowerCase();
    payment.providerId = String(payout.data?.id ?? "");
    payment.reference = String(payout.data?.utr ?? payout.data?.id ?? "");
    payment.status = state === "processed" ? "success" : ["failed", "reversed", "cancelled", "rejected"].includes(state) ? "failed" : state === "pending" ? "pending" : "processing";
    if (payment.status === "success") payment.processedAt = new Date();
    await payment.save();
    await redis.del("partnerPayments:all");
    return res.json({ success: true, message: `RazorpayX payout ${state || "created"}.`, payout: safePayment(payment) });
  } catch (error: any) {
    console.error("RazorpayX payout failed:", error?.response?.data ?? error?.message ?? error);
    return res.status(502).json({ success: false, message: error?.response?.data?.error?.description || "RazorpayX could not create the payout. Verify the RazorpayX account and beneficiary details." });
  }
}

export async function handleRazorpayXPayoutWebhook(req: Request, res: Response) {
  const secret = process.env.RAZORPAYX_WEBHOOK_SECRET;
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));
  const signature = String(req.headers["x-razorpay-signature"] ?? "");
  if (!secret || !signature) return res.status(400).json({ success: false, message: "Missing RazorpayX webhook configuration or signature." });
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const actualBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return res.status(400).json({ success: false, message: "Invalid webhook signature." });
  try {
    const body = JSON.parse(raw.toString("utf8"));
    const payout = body?.payload?.payout?.entity;
    if (!payout?.id) return res.status(200).json({ success: true, ignored: true });
    const state = String(payout.status ?? body.event?.split(".")[1] ?? "").toLowerCase();
    const payment = await PartnerPayment.findOne({ providerId: payout.id });
    if (!payment) return res.status(200).json({ success: true, ignored: true });
    if (payment.status !== "success") {
      payment.status = state === "processed" ? "success" : ["failed", "reversed", "rejected", "cancelled"].includes(state) ? "failed" : "processing";
      payment.reference = String(payout.utr ?? payment.reference ?? "");
      if (payment.status === "success") payment.processedAt = new Date();
      await payment.save();
      await redis.del("partnerPayments:all");
    }
    return res.json({ success: true });
  } catch (error) {
    console.error("RazorpayX webhook handling failed:", error);
    return res.status(500).json({ success: false, message: "Webhook processing failed." });
  }
}

// ==========================================
// GET ALL PARTNER PAYMENTS
// ==========================================

export const getAllPartnerPayments = async (
    req: Request,
    res: Response
) => {

    try {

        const cacheKey =
            "partnerPayments:all";


        // ======================================
        // CHECK REDIS FIRST
        // ======================================

        const cachedPayments =
            await redis.get(cacheKey);


        if (cachedPayments) {

            return res.status(200).json({

                success: true,

                source: "redis",

                payments:
                    JSON.parse(cachedPayments)

            });

        }


        // ======================================
        // GET FROM DATABASE
        // ======================================

        const payments =
            await PartnerPayment
                .find()
                .sort({
                    createdAt: -1
                })
                .lean();


        // ======================================
        // SAVE TO REDIS
        // ======================================

        await redis.set(

            cacheKey,

            JSON.stringify(payments),

            "EX",

            600

        );


        // ======================================
        // RESPONSE
        // ======================================

        return res.status(200).json({

            success: true,

            source: "database",

            payments

        });

    }
    catch (error) {

        console.log(
            "Get all partner payments error:",
            error
        );


        return res.status(500).json({

            success: false,

            message:
                "Failed to fetch partner payments"

        });

    }

};

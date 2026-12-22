
const express = require("express");
const jwt = require("jsonwebtoken");
const Stripe = require("stripe");

const { db } = require("../config/firebase");

const router = express.Router();

const stripe = process.env.STRIPE_SECRET_KEY
    ? new Stripe(process.env.STRIPE_SECRET_KEY)
    : null;

const SESSION_SECRET = process.env.MERCURY_SESSION_SECRET;

const PLANS = {
    starter: {
        priceId: process.env.STRIPE_STARTER_PRICE_ID
    },
    business: {
        priceId: process.env.STRIPE_BUSINESS_PRICE_ID
    }
};

function authenticateSession(req, res, next) {
    if (!SESSION_SECRET) {
        return res.status(500).json({
            error: "Session authentication unavailable"
        });
    }

    const token = req.cookies?.mercury_session;

    if (!token) {
        return res.status(401).json({
            error: "Please log in"
        });
    }

    try {
        const decoded = jwt.verify(token, SESSION_SECRET);
        req.customerId = decoded.customerId;
        next();
    } catch {
        return res.status(401).json({
            error: "Session expired. Please log in again."
        });
    }
}

// Create a Stripe Checkout session
router.post("/checkout", authenticateSession, async (req, res) => {
    try {
        if (!stripe) {
            return res.status(503).json({
                error: "Payment system is not configured"
            });
        }

        const { plan } = req.body;

        if (!PLANS[plan]) {
            return res.status(400).json({
                error: "Invalid subscription plan"
            });
        }

        const priceId = PLANS[plan].priceId;

        if (!priceId) {
            return res.status(503).json({
                error: "Plan pricing is not configured"
            });
        }

        const customerRef = db.collection("customers")
            .doc(req.customerId);

        const customerDoc = await customerRef.get();

        if (!customerDoc.exists) {
            return res.status(404).json({
                error: "Customer not found"
            });
        }

        const customer = customerDoc.data();

        if (customer.status !== "active") {
            return res.status(403).json({
                error: "Account inactive"
            });
        }

        if (customer.plan === plan &&
            customer.subscriptionStatus === "active") {
            return res.status(409).json({
                error: "You already have this subscription"
            });
        }

        const session = await stripe.checkout.sessions.create({
            mode: "subscription",

            ...(customer.stripeCustomerId
                ? { customer: customer.stripeCustomerId }
                : { customer_email: customer.email }),

            client_reference_id: req.customerId,

            line_items: [
                {
                    price: priceId,
                    quantity: 1
                }
            ],

            metadata: {
                customerId: req.customerId,
                plan
            },

            subscription_data: {
                metadata: {
                    customerId: req.customerId,
                    plan
                }
            },

            success_url:
                "https://mercuryproductapi.onrender.com/dashboard?checkout=success",

            cancel_url:
                "https://mercuryproductapi.onrender.com/#pricing"
        });

        res.json({
            checkoutUrl: session.url
        });

    } catch (error) {
        console.error("Checkout error:", error);

        res.status(500).json({
            error: "Unable to create checkout session"
        });
    }
});

// Update Firebase from a verified Stripe subscription
async function syncSubscription(subscription) {
    const customerId = subscription.metadata?.customerId;
    const plan = subscription.metadata?.plan;

    if (!customerId || !PLANS[plan]) {
        console.error("Subscription is missing valid customer metadata.");
        return;
    }

    const customerRef = db.collection("customers").doc(customerId);
    const customerDoc = await customerRef.get();

    if (!customerDoc.exists) {
        console.error("Stripe customer does not exist in Firebase.");
        return;
    }

    const isActive = ["active", "trialing"].includes(subscription.status);

    await customerRef.update({
        plan: isActive ? plan : "free",
        stripeCustomerId: subscription.customer,
        stripeSubscriptionId: subscription.id,
        subscriptionStatus: subscription.status,
        subscriptionUpdatedAt: new Date().toISOString()
    });
}

// Stripe webhook
router.post("/webhook", async (req, res) => {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
        return res.status(503).send("Webhook is not configured.");
    }

    let event;

    try {
        const signature = req.headers["stripe-signature"];

        event = stripe.webhooks.constructEvent(
            req.body,
            signature,
            process.env.STRIPE_WEBHOOK_SECRET
        );

    } catch (error) {
        console.error("Webhook signature verification failed:", error.message);
        return res.status(400).send("Invalid webhook signature.");
    }

    try {
        switch (event.type) {
            case "checkout.session.completed": {
                const session = event.data.object;

                if (session.mode === "subscription" &&
                    session.subscription) {
                    const subscription =
                        await stripe.subscriptions.retrieve(
                            session.subscription
                        );

                    await syncSubscription(subscription);
                }

                break;
            }

            case "customer.subscription.updated":
            case "customer.subscription.deleted": {
                await syncSubscription(event.data.object);
                break;
            }

            default:
                break;
        }

        res.json({ received: true });

    } catch (error) {
        console.error("Webhook processing error:", error);

        res.status(500).json({
            error: "Webhook processing failed"
        });
    }
});

module.exports = router;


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
    starter: process.env.STRIPE_STARTER_PRICE_ID,
    business: process.env.STRIPE_BUSINESS_PRICE_ID
};

const ACTIVE_STATUSES = ["active", "trialing"];
const BLOCKING_STATUSES = [
    "active",
    "trialing",
    "past_due",
    "unpaid",
    "incomplete"
];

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

function getPlan(subscription) {
    const items = subscription.items?.data || [];

    if (items.length !== 1) return null;

    return Object.keys(PLANS).find(
        plan => PLANS[plan] &&
            PLANS[plan] === items[0].price?.id
    ) || null;
}

// CHECKOUT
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

        if (customer.stripeCustomerId) {
            const subscriptions = await stripe.subscriptions.list({
                customer: customer.stripeCustomerId,
                status: "all",
                limit: 100
            });

            const existing = subscriptions.data.find(sub =>
                BLOCKING_STATUSES.includes(sub.status)
            );

            if (existing) {
                return res.status(409).json({
                    error: "Cancel your existing subscription before purchasing another plan."
                });
            }
        }

        if (BLOCKING_STATUSES.includes(customer.subscriptionStatus)) {
            return res.status(409).json({
                error: "Your existing subscription is still active."
            });
        }

        const session = await stripe.checkout.sessions.create({
            mode: "subscription",

            ...(customer.stripeCustomerId
                ? { customer: customer.stripeCustomerId }
                : { customer_email: customer.email }),

            client_reference_id: req.customerId,

            line_items: [{
                price: PLANS[plan],
                quantity: 1
            }],

            metadata: {
                customerId: req.customerId
            },

            subscription_data: {
                metadata: {
                    customerId: req.customerId
                }
            },

            success_url:
                "https://mercuryproductapi.onrender.com/dashboard?checkout=success",

            cancel_url:
                "https://mercuryproductapi.onrender.com/#pricing"
        });

        res.json({ checkoutUrl: session.url });

    } catch (error) {
        console.error("Checkout error:", error);

        res.status(500).json({
            error: "Unable to create checkout session"
        });
    }
});

// SYNC SUBSCRIPTION
async function syncSubscription(subscription, event) {
    const customerId = subscription.metadata?.customerId;
    const plan = getPlan(subscription);

    if (!customerId || !plan) {
        throw new Error("Invalid subscription metadata or price ID");
    }

    const customerRef = db.collection("customers").doc(customerId);

    await db.runTransaction(async transaction => {
        const doc = await transaction.get(customerRef);

        if (!doc.exists) {
            throw new Error("Customer not found");
        }

        const customer = doc.data();

        if (
            customer.stripeCustomerId &&
            customer.stripeCustomerId !== String(subscription.customer)
        ) {
            throw new Error("Stripe customer mismatch");
        }

        const processedEvents = customer.processedStripeEvents || [];

        if (processedEvents.includes(event.id)) {
            return;
        }

        const active = ACTIVE_STATUSES.includes(subscription.status);

        transaction.update(customerRef, {
            plan: active ? plan : "free",
            stripeCustomerId: String(subscription.customer),
            stripeSubscriptionId: subscription.id,
            subscriptionStatus: subscription.status,
            subscriptionUpdatedAt: new Date().toISOString(),
            cancelAtPeriodEnd: subscription.cancel_at_period_end,
cancelAt: subscription.cancel_at
    ? new Date(subscription.cancel_at * 1000).toISOString()
    : null,
            processedStripeEvents: [
                ...processedEvents.slice(-99),
                event.id
            ]
        });
    });
}

// CANCEL SUBSCRIPTION AT PERIOD END
router.post("/cancel", authenticateSession, async (req, res) => {
    try {
        if (!stripe) {
            return res.status(503).json({
                error: "Payment system is not configured"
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

        if (!customer.stripeSubscriptionId) {
            return res.status(400).json({
                error: "No subscription found"
            });
        }

        const subscription = await stripe.subscriptions.retrieve(
            customer.stripeSubscriptionId
        );

        if (!ACTIVE_STATUSES.includes(subscription.status)) {
            return res.status(400).json({
                error: "Subscription cannot be canceled"
            });
        }

        if (subscription.cancel_at_period_end) {
            return res.status(409).json({
                error: "Subscription is already scheduled for cancellation"
            });
        }

        const updated = await stripe.subscriptions.update(
            subscription.id,
            { cancel_at_period_end: true }
        );

        res.json({
            message: "Subscription cancellation scheduled",
            cancelAt: updated.cancel_at
        });

    } catch (error) {
        console.error("Cancellation error:", error);

        res.status(500).json({
            error: "Unable to cancel subscription"
        });
    }
});

// WEBHOOK
router.post("/webhook", async (req, res) => {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
        return res.status(503).send("Webhook is not configured.");
    }

    let event;

    try {
        event = stripe.webhooks.constructEvent(
            req.body,
            req.headers["stripe-signature"],
            process.env.STRIPE_WEBHOOK_SECRET
        );
    } catch (error) {
        console.error("Webhook signature error:", error.message);
        return res.status(400).send("Invalid webhook signature.");
    }

    try {
        if (
            event.type === "checkout.session.completed"
        ) {
            const session = event.data.object;

            if (session.mode === "subscription" && session.subscription) {
                const subscription = await stripe.subscriptions.retrieve(
                    session.subscription
                );

                await syncSubscription(subscription, event);
            }
        }

        if (
            event.type === "customer.subscription.updated" ||
            event.type === "customer.subscription.deleted"
        ) {
            const subscription = await stripe.subscriptions.retrieve(
                event.data.object.id
            );

            await syncSubscription(subscription, event);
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

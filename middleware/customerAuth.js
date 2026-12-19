
const crypto = require("crypto");
const { db } = require("../config/firebase");
const { FieldValue } = require("firebase-admin/firestore");
const { rateLimit } = require("express-rate-limit");

const PLAN_LIMITS = {
    free: 100,
    starter: 5000,
    business: 50000
};


const customerLimiters = {
    free: rateLimit({
        windowMs: 60 * 1000,
        limit: 10,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        keyGenerator: (req) => req.customer.id
    }),

    starter: rateLimit({
        windowMs: 60 * 1000,
        limit: 60,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        keyGenerator: (req) => req.customer.id
    }),

    business: rateLimit({
        windowMs: 60 * 1000,
        limit: 120,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        keyGenerator: (req) => req.customer.id
    })
};

async function customerAuth(req, res, next) {
    try {
        const apiKey = req.headers["x-api-key"];

        if (!apiKey) {
            return res.status(401).json({ error: "API key required" });
        }

        const keyHash = crypto
            .createHash("sha256")
            .update(apiKey)
            .digest("hex");

        const snapshot = await db
            .collection("customers")
            .where("apiKeyHash", "==", keyHash)
            .limit(1)
            .get();

        if (snapshot.empty) {
            return res.status(403).json({ error: "Invalid API key" });
        }

        const customerDoc = snapshot.docs[0];
        const customer = customerDoc.data();

        if (customer.status !== "active") {
            return res.status(403).json({ error: "Account inactive" });
        }

        const currentMonth = new Date().toISOString().slice(0, 7);

        let requests = customer.requests || 0;

        if (customer.usageMonth !== currentMonth) {
            requests = 0;
        }

        const limit = PLAN_LIMITS[customer.plan] || PLAN_LIMITS.free;

        if (requests >= limit) {
            return res.status(429).json({
                error: "Monthly request limit reached",
                plan: customer.plan,
                limit,
                requests
            });
        }

        const newRequests = requests + 1;

        await customerDoc.ref.update({
            requests: newRequests,
            usageMonth: currentMonth
        });

        req.customer = {
            id: customerDoc.id,
            ...customer,
            requests: newRequests,
            usageMonth: currentMonth
        };

                const limiter = customerLimiters[customer.plan] || customerLimiters.free;

        limiter(req, res, next);

    } catch (error) {
        console.error("Customer authentication error:", error);

        res.status(500).json({
            error: "Authentication failed"
        });
    }
}

module.exports = customerAuth;

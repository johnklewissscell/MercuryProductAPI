const express = require("express");
const crypto = require("crypto");
const router = express.Router();

const { db } = require("../config/firebase");

// Protect customer creation with your admin secret
function authenticateAdmin(req, res, next) {
    const secret = req.headers["x-admin-secret"];
    const expected = process.env.MERCURY_ADMIN_SECRET;

    console.log({
        headerReceived: Boolean(secret),
        envLoaded: Boolean(expected),
        match: Boolean(secret && expected && secret === expected),
        headerLength: secret?.length,
        envLength: expected?.length
    });

    if (!secret || !expected || secret !== expected) {
        return res.status(403).json({ error: "Unauthorized" });
    }

    next();
}

// Create a new customer
router.post("/", authenticateAdmin, async (req, res) => {
    try {
        const { name, email, plan = "free" } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                error: "Name and email are required"
            });
        }

        const apiKey = "mrc_live_" + crypto.randomBytes(32).toString("hex");

        const keyHash = crypto
            .createHash("sha256")
            .update(apiKey)
            .digest("hex");

        const customerRef = db.collection("customers").doc();

        await customerRef.set({
    name,
    email,
    plan,
    apiKeyHash: keyHash,
    requests: 0,
    createdAt: new Date().toISOString(),
    status: "active"
});

const savedDoc = await customerRef.get();

console.log("HASH GENERATED:", keyHash);
console.log("HASH SAVED:", savedDoc.data().apiKeyHash);
console.log("MATCH:", keyHash === savedDoc.data().apiKeyHash);

        res.status(201).json({
            message: "Customer created successfully",
            customerId: customerRef.id,
            apiKey
        });

    } catch (error) {
        console.error("Customer creation error:", error);

        res.status(500).json({
            error: "Unable to create customer"
        });
    }
});

module.exports = router;
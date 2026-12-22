
const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const router = express.Router();

const { db } = require("../config/firebase");

const SESSION_SECRET = process.env.MERCURY_SESSION_SECRET;

const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
};

const PLAN_LIMITS = {
    free: 100,
    starter: 5000,
    business: 50000
};

// Verify customer dashboard session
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

// Admin authentication
function authenticateAdmin(req, res, next) {
    const secret = req.headers["x-admin-secret"];
    const expected = process.env.MERCURY_ADMIN_SECRET;

    if (!secret || !expected || secret !== expected) {
        return res.status(403).json({
            error: "Unauthorized"
        });
    }

    next();
}

// ADMIN: Create customer
router.post("/", authenticateAdmin, async (req, res) => {
    try {
        const { name, email, plan = "free" } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                error: "Name and email are required"
            });
        }

        if (!PLAN_LIMITS[plan]) {
            return res.status(400).json({
                error: "Invalid plan"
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
    email: email.toLowerCase().trim(),
    plan,
    subscriptionStatus: "none",
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    subscriptionUpdatedAt: null,
    lastStripeEventCreated: 0,
    apiKeyHash: keyHash,
            apiKeyHash: keyHash,
            requests: 0,
            usageMonth: new Date().toISOString().slice(0, 7),
            createdAt: new Date().toISOString(),
            status: "active"
        });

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

// CUSTOMER: Register
router.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                error: "Name, email, and password are required"
            });
        }

        if (typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string") {
            return res.status(400).json({
                error: "Invalid input"
            });
        }

        if (name.trim().length > 100 ||
            email.trim().length > 254 ||
            password.length < 12 ||
            password.length > 128) {
            return res.status(400).json({
                error: "Check your name, email, and password length. Passwords must be 12–128 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existing = await db.collection("customers")
            .where("email", "==", normalizedEmail)
            .limit(1)
            .get();

        if (!existing.empty) {
            return res.status(409).json({
                error: "An account with this email already exists"
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const apiKey = "mrc_live_" + crypto.randomBytes(32).toString("hex");

        const apiKeyHash = crypto
            .createHash("sha256")
            .update(apiKey)
            .digest("hex");

        const customerRef = db.collection("customers").doc();

        await customerRef.set({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    plan: "free",
    subscriptionStatus: "none",
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    subscriptionUpdatedAt: null,
    lastStripeEventCreated: 0,
    apiKeyHash,
            requests: 0,
            usageMonth: new Date().toISOString().slice(0, 7),
            createdAt: new Date().toISOString(),
            status: "active"
        });

        res.status(201).json({
            message: "Account created successfully",
            customerId: customerRef.id,
            apiKey
        });

    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            error: "Unable to create account"
        });
    }
});

// CUSTOMER: Login
router.post("/login", async (req, res) => {
    try {
        if (!SESSION_SECRET) {
            return res.status(500).json({
                error: "Session authentication unavailable"
            });
        }

        const { email, password } = req.body;

        if (typeof email !== "string" ||
            typeof password !== "string") {
            return res.status(400).json({
                error: "Email and password are required"
            });
        }

        const snapshot = await db.collection("customers")
            .where("email", "==", email.trim().toLowerCase())
            .limit(1)
            .get();

        if (snapshot.empty) {
            return res.status(401).json({
                error: "Invalid email or password"
            });
        }

        const customerDoc = snapshot.docs[0];
        const customer = customerDoc.data();

        if (!customer.passwordHash ||
            !(await bcrypt.compare(password, customer.passwordHash))) {
            return res.status(401).json({
                error: "Invalid email or password"
            });
        }

        if (customer.status !== "active") {
            return res.status(403).json({
                error: "Account inactive"
            });
        }

        const token = jwt.sign(
            { customerId: customerDoc.id },
            SESSION_SECRET,
            { expiresIn: "7d" }
        );

        res.cookie("mercury_session", token, COOKIE_OPTIONS);

        res.json({
            message: "Login successful"
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            error: "Unable to log in"
        });
    }
});

// CUSTOMER: Account information
router.get("/me", authenticateSession, async (req, res) => {
    try {
        const customerDoc = await db.collection("customers")
            .doc(req.customerId)
            .get();

        if (!customerDoc.exists) {
            return res.status(404).json({
                error: "Account not found"
            });
        }

        const customer = customerDoc.data();

        if (customer.status !== "active") {
            return res.status(403).json({
                error: "Account inactive"
            });
        }

        const currentMonth = new Date().toISOString().slice(0, 7);

        const requests = customer.usageMonth === currentMonth
            ? customer.requests || 0
            : 0;

        const limit = PLAN_LIMITS[customer.plan] || PLAN_LIMITS.free;

        res.json({
    name: customer.name,
    email: customer.email,
    subscriptionStatus: customer.subscriptionStatus || "none",
cancelAtPeriodEnd: customer.cancelAtPeriodEnd === true,
cancelAt: customer.cancelAt || null,
    plan: customer.plan,
    requests,
    limit,
    remaining: Math.max(0, limit - requests),
    usagePercentage: Math.min(100, (requests / limit) * 100),
    status: customer.status,
    createdAt: customer.createdAt
});

    } catch (error) {
        console.error("Account lookup error:", error);

        res.status(500).json({
            error: "Unable to retrieve account"
        });
    }
});

// CUSTOMER: Logout
router.post("/logout", authenticateSession, (req, res) => {
    res.clearCookie("mercury_session", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/"
    });

    res.json({
        message: "Logged out successfully"
    });
});

// Rotate a customer's API key
router.post("/rotate-key", authenticateSession, async (req, res) => {
    try {
        const apiKey = "mrc_live_" + crypto.randomBytes(32).toString("hex");

        const keyHash = crypto
            .createHash("sha256")
            .update(apiKey)
            .digest("hex");

        await db.collection("customers")
            .doc(req.customerId)
            .update({
                apiKeyHash: keyHash,
                apiKeyUpdatedAt: new Date().toISOString()
            });

        res.json({
            message: "API key rotated successfully",
            apiKey
        });

    } catch (error) {
        console.error("API key rotation error:", error);

        res.status(500).json({
            error: "Unable to rotate API key"
        });
    }
});

module.exports = router;

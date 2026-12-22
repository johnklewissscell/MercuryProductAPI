
require("dotenv").config();
require("./config/firebase");

const express = require("express");
const path = require("path");

const app = express();

const customerRoutes = require("./routes/customers");
const productRoutes = require("./routes/products");
const billingRoutes = require("./routes/billing");
const cookieParser = require("cookie-parser");

// Stripe webhook must receive the raw request body
app.use(
    "/api/v1/billing/webhook",
    express.raw({ type: "application/json" })
);

app.use(express.json());
app.use(cookieParser());

// API routes
app.use("/api/v1/customers", customerRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/billing", billingRoutes);

// Website files
app.use(express.static(path.join(__dirname, "public")));

// Homepage
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Documentation
app.get("/docs", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "docs.html"));
});

app.get("/dashboard", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// API status
app.get("/status", (req, res) => {
    res.json({
        name: "Mercury Product API",
        version: "1.0.0",
        status: "online"
    });
});

const PORT = process.env.PORT || 8080;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Mercury running on port ${PORT}`);
});

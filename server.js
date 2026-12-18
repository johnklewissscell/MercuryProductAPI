require("dotenv").config();
require("./config/firebase");
const express = require("express");
const app = express();

app.use(express.json());

const productRoutes = require("./routes/products");
console.log("Mercury product routes loaded");
app.use("/api/v1/products", productRoutes);

app.get("/", (req, res) => {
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

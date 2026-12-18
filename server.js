
const express = require("express");
const app = express();
const PORT = 8080;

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

app.listen(PORT, "127.0.0.1", () => {
    console.log(`Mercury running at http://127.0.0.1:${PORT}`);
});

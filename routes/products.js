
const express = require("express");
const router = express.Router();
const customerAuth = require("../middleware/customerAuth");

const HEADERS = {
    "User-Agent": "MercuryProductAPI/1.0 (johnklewisss@gmail.com)"
};

// Standardize product information
function formatProduct(p) {
    const clean = value => {
        if (Array.isArray(value)) {
            return [...new Set(
                value.map(v => String(v).replace(/^[a-z]{2}:/i, "").trim())
            )].join(", ") || "Unknown";
        }
        return value || "Unknown";
    };

    let name = p.product_name || "Unknown";
    const brand = clean(p.brands);

    if (brand !== "Unknown") {
        const brands = brand.split(",").map(b => b.trim());

        for (const b of brands) {
            name = name.replace(
                new RegExp(`(?:\\s*[-–]\\s*${b})+$`, "i"),
                ""
            ).trim();
        }
    }

    return {
        upc: p.code || null,
        name,
        brand,
        category: clean(p.categories),
        quantity: p.quantity || null,
        image: p.image_url || null,
        ingredients: p.ingredients_text || null,
        nutrition: p.nutriments || null
    };
}

// SEARCH OpenFoodFacts by brand or category
// SEARCH Open Food Facts using Search-a-licious
router.get("/search", customerAuth, async (req, res) => {
    try {
        const brand = (req.query.brand || "").trim();
        const category = (req.query.category || "").trim();

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const pageSize = Math.min(
            50,
            Math.max(1, parseInt(req.query.page_size) || 20)
        );

        if (!brand && !category) {
            return res.status(400).json({
                error: "Provide a brand or category"
            });
        }

        const params = new URLSearchParams({
            q: [brand, category].filter(Boolean).join(" "),
            page: String(page),
            page_size: String(pageSize),
            fields: "code,product_name,brands,categories,quantity,image_url,ingredients_text,nutriments"
        });

        const response = await fetch(
            `https://search.openfoodfacts.org/search?${params}`,
            {
                headers: HEADERS,
                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {
            const errorBody = await response.text();

            console.log("SEARCH HTTP STATUS:", response.status);
            console.log("SEARCH ERROR BODY:", errorBody);

            return res.status(502).json({
                error: "Product database unavailable"
            });
        }

        const data = await response.json();
        const hits = data.hits || [];

        
res.json({
    source: {
        name: "Open Food Facts",
        website: "https://world.openfoodfacts.org/",
        databaseLicense: "Open Database License (ODbL)",
        databaseLicenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
        contentsLicense: "Database Contents License (DBCL)",
        contentsLicenseUrl: "https://opendatacommons.org/licenses/dbcl/1-0/",
        imageLicense: "Creative Commons Attribution ShareAlike (CC BY-SA)",
        disclaimer: "Product information is community-contributed and may be incomplete, outdated, or inaccurate. Verify important product information with the manufacturer.",
        imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/"
    },
    count: data.count || 0,
    page: data.page || page,
    page_size: data.page_size || pageSize,
    page_count: data.page_count || 0,
    results: hits.map(formatProduct)
});


    } catch (error) {
        console.error("Mercury Search Error:", error);

        res.status(502).json({
            error: "Unable to search products"
        });
    }
});

module.exports = router;

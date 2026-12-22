
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("loginForm");
    const message = document.getElementById("message");

    const params = new URLSearchParams(window.location.search);
    const selectedPlan = params.get("plan");
    const validPlans = ["starter", "business"];

    const registerLink = document.getElementById("registerLink");

    if (registerLink && validPlans.includes(selectedPlan)) {
        registerLink.href = `/register.html?plan=${selectedPlan}`;
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();

        message.textContent = "Signing in...";

        try {
            const response = await fetch("/api/v1/customers/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    email: document.getElementById("email").value,
                    password: document.getElementById("password").value
                })
            });

            const data = await response.json();

            if (!response.ok) {
                message.textContent = data.error || "Login failed.";
                return;
            }

            if (selectedPlan && validPlans.includes(selectedPlan)) {
                message.textContent = "Preparing checkout...";

                const checkoutResponse = await fetch(
                    "/api/v1/billing/checkout",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        credentials: "same-origin",
                        body: JSON.stringify({
                            plan: selectedPlan
                        })
                    }
                );

                const checkoutData = await checkoutResponse.json();

                if (!checkoutResponse.ok) {
                    message.textContent =
                        checkoutData.error || "Unable to start checkout.";
                    return;
                }

                const checkoutUrl = new URL(checkoutData.checkoutUrl);

                if (checkoutUrl.origin !== "https://checkout.stripe.com") {
                    throw new Error("Invalid checkout destination.");
                }

                window.location.href = checkoutUrl.href;
                return;
            }

            window.location.href = "/dashboard";

        } catch (error) {
            message.textContent =
                error.message || "Unable to connect to Mercury.";

            console.error("Login error:", error);
        }
    });
});

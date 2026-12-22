
document.addEventListener("DOMContentLoaded", async () => {
    const elements = {
        plan: document.getElementById("plan"),
        requests: document.getElementById("requests"),
        limit: document.getElementById("limit"),
        apiKey: document.getElementById("apiKey"),
        accountName: document.getElementById("accountName"),
        accountEmail: document.getElementById("accountEmail"),
        accountStatus: document.getElementById("accountStatus"),
        subscription: document.getElementById("subscription"),
        usagePercentage: document.getElementById("usagePercentage"),
        usageFill: document.getElementById("usageFill"),
        usageUsed: document.getElementById("usageUsed"),
        cancelSubscription: document.getElementById("cancelSubscription"),
subscriptionMessage: document.getElementById("subscriptionMessage"),
        usageTotal: document.getElementById("usageTotal"),
        copyKey: document.getElementById("copyKey"),
        remaining: document.getElementById("remaining")
    };

    const logoutButton = document.getElementById("logoutButton");
    const rotateButton = document.getElementById("rotateKey");
    const keyMessage = document.getElementById("keyMessage");

    let keyReadyToCopy = false;
    let newKey = "";

    async function copyKey() {
        if (!newKey) return;

        try {
            await navigator.clipboard.writeText(newKey);
            keyMessage.textContent = "API key copied successfully.";
            keyMessage.style.color = "#39704c";
        } catch {
            keyMessage.textContent =
                "Copy unavailable. Select and copy the displayed key manually.";
            keyMessage.style.color = "#a13c35";
        }
    }

    try {
        const response = await fetch("/api/v1/customers/me", {
            credentials: "same-origin"
        });

        if (response.status === 401) {
            window.location.href = "/login.html";
            return;
        }

        if (!response.ok) {
            throw new Error("Unable to load account.");
        }

        const customer = await response.json();

        const isPaid = customer.plan !== "free";

elements.cancelSubscription.hidden = !isPaid;

if (isPaid && customer.cancelAtPeriodEnd) {
    const date = customer.cancelAt
        ? new Date(customer.cancelAt).toLocaleDateString()
        : "the end of your billing period";

    elements.cancelSubscription.disabled = true;
    elements.cancelSubscription.textContent = "Cancellation scheduled";

    elements.subscriptionMessage.textContent =
        `Your subscription will end on ${date}. Your paid access remains active until then.`;

} else if (isPaid) {
    elements.subscriptionMessage.textContent =
        "Your subscription is active. You can cancel at the end of your billing period.";
}
        elements.plan.textContent = customer.plan.toUpperCase();
        elements.requests.textContent = customer.requests.toLocaleString();
        elements.limit.textContent = customer.limit.toLocaleString();
        elements.remaining.textContent = customer.remaining.toLocaleString();

        elements.accountName.textContent = customer.name;
        elements.accountEmail.textContent = customer.email;
        elements.accountStatus.textContent = customer.status;
        elements.subscription.textContent = customer.plan.toUpperCase();

        elements.usagePercentage.textContent =
            `${customer.usagePercentage.toFixed(1)}%`;

        elements.usageFill.style.width =
            `${customer.usagePercentage}%`;

        elements.usageUsed.textContent =
            `${customer.requests.toLocaleString()} requests`;

        elements.usageTotal.textContent =
            `${customer.limit.toLocaleString()} requests`;

        elements.apiKey.textContent =
            "API key is shown once during registration or generation.";

        elements.copyKey.disabled = true;

    } catch (error) {
        console.error("Dashboard error:", error);
        elements.accountName.textContent = "Unable to load account";
    }

    elements.copyKey.addEventListener("click", copyKey);

    logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;
        logoutButton.textContent = "Signing out...";

        try {
            const response = await fetch("/api/v1/customers/logout", {
                method: "POST",
                credentials: "same-origin"
            });

            if (!response.ok) {
                throw new Error("Logout failed");
            }

            window.location.href = "/login.html";

        } catch (error) {
            console.error(error);
            logoutButton.disabled = false;
            logoutButton.textContent = "Sign out";
            alert("Unable to sign out. Please try again.");
        }
    });

    rotateButton.addEventListener("click", async () => {
        if (keyReadyToCopy) {
            await copyKey();
            return;
        }

        const confirmed = confirm(
            "Generate a new API key? Your existing key will stop working immediately."
        );

        if (!confirmed) return;

        rotateButton.disabled = true;
        rotateButton.textContent = "Generating...";

        try {
            const response = await fetch("/api/v1/customers/rotate-key", {
                method: "POST",
                credentials: "same-origin"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Rotation failed");
            }

            newKey = data.apiKey;
            keyReadyToCopy = true;

            elements.apiKey.textContent = newKey;
            elements.copyKey.disabled = false;

            keyMessage.textContent =
                "New key generated. Copy it and store it securely.";

            keyMessage.style.color = "#244e70";

            rotateButton.textContent = "Copy new API key";

        } catch (error) {
            keyMessage.textContent = error.message;
            keyMessage.style.color = "#a13c35";
            rotateButton.textContent = "Generate new API key";

        } finally {
            rotateButton.disabled = false;
        }
    });
    elements.cancelSubscription.addEventListener("click", async () => {
    const confirmed = confirm(
        "Are you sure you want to cancel? Your paid access will remain active until the end of your billing period."
    );

    if (!confirmed) return;

    elements.cancelSubscription.disabled = true;
    elements.cancelSubscription.textContent = "Processing...";

    try {
        const response = await fetch("/api/v1/billing/cancel", {
            method: "POST",
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Cancellation failed.");
        }

        const date = data.cancelAt
            ? new Date(data.cancelAt * 1000).toLocaleDateString()
            : "the end of your billing period";

        elements.cancelSubscription.textContent = "Cancellation scheduled";

        elements.subscriptionMessage.textContent =
            `Your subscription will end on ${date}. Your paid access remains active until then.`;

    } catch (error) {
        elements.cancelSubscription.disabled = false;
        elements.cancelSubscription.textContent = "Cancel subscription";
        elements.subscriptionMessage.textContent = error.message;
    }
});
});

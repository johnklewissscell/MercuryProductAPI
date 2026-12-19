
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
        usageTotal: document.getElementById("usageTotal"),
        copyKey: document.getElementById("copyKey"),
        remaining: document.getElementById("remaining")
    };

    try {
        const response = await fetch("/api/v1/customers/me", {
            credentials: "same-origin"
        });

        if (!response.ok) {
    const error = await response.text();
    console.error("Dashboard authentication failed:", response.status, error);
    elements.accountName.textContent = "Login required (" + response.status + ")";
    return;
}

        const customer = await response.json();

        elements.plan.textContent = customer.plan;
        elements.requests.textContent = customer.requests.toLocaleString();
        elements.limit.textContent = customer.limit.toLocaleString();
        elements.remaining.textContent = customer.remaining.toLocaleString();
        elements.accountName.textContent = customer.name;
        elements.accountEmail.textContent = customer.email;
        elements.accountStatus.textContent = customer.status;
        elements.subscription.textContent = customer.plan.toUpperCase();

        const percentage = Math.min(
            100,
            (customer.requests / customer.limit) * 100
        );

        elements.usagePercentage.textContent =
            `${percentage.toFixed(1)}%`;

        elements.usageFill.style.width = `${percentage}%`;
        elements.usageUsed.textContent =
            customer.requests.toLocaleString();
        elements.usageTotal.textContent =
            customer.limit.toLocaleString();

        elements.apiKey.textContent =
            "API key is shown once during registration. Store it securely.";

        elements.copyKey.disabled = true;
        elements.copyKey.textContent = "Unavailable";

    } catch (error) {
        console.error("Dashboard error:", error);
        elements.accountName.textContent =
            "Unable to load account";
    }
    const logoutButton = document.getElementById("logoutButton");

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

const rotateButton = document.getElementById("rotateKey");
const keyMessage = document.getElementById("keyMessage");

rotateButton.addEventListener("click", async () => {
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

        const newKey = data.apiKey;

        elements.apiKey.textContent = newKey;

        keyMessage.textContent =
            "New key generated. Copy it and store it securely.";

        keyMessage.style.color = "#244e70";

        rotateButton.textContent = "Copy new API key";

        rotateButton.onclick = async () => {
            try {
                await navigator.clipboard.writeText(newKey);
                keyMessage.textContent = "API key copied.";
            } catch {
                keyMessage.textContent = "Select and copy the key manually.";
            }
        };

    } catch (error) {
        keyMessage.textContent = error.message;
        keyMessage.style.color = "#a13c35";
        rotateButton.textContent = "Generate new API key";
    }

    rotateButton.disabled = false;
});

});

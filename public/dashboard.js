
document.addEventListener("DOMContentLoaded", () => {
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
        copyKey: document.getElementById("copyKey")
    };

    // Display placeholders until customer authentication is implemented.
    const showMessage = message => {
        elements.accountName.textContent = message;
        elements.accountEmail.textContent = "Not connected";
        elements.accountStatus.textContent = "Not connected";
        elements.subscription.textContent = "Not connected";
    };

    showMessage("Awaiting customer login");

    // Copy API key once securely provided by the backend.
    elements.copyKey.addEventListener("click", async () => {
        const key = elements.apiKey.textContent.trim();

        if (!key.startsWith("mrc_live_")) {
            alert("No API key is currently available.");
            return;
        }

        try {
            await navigator.clipboard.writeText(key);
            elements.copyKey.textContent = "Copied";

            setTimeout(() => {
                elements.copyKey.textContent = "Copy key";
            }, 2000);
        } catch {
            alert("Unable to copy API key.");
        }
    });
});

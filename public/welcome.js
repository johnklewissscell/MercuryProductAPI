
document.addEventListener("DOMContentLoaded", () => {
    const apiKey = sessionStorage.getItem("mercuryNewApiKey");

    const keyElement = document.getElementById("apiKey");
    const copyButton = document.getElementById("copyKey");
    const message = document.getElementById("message");

    // Preserve the selected subscription plan
    const selectedPlan = sessionStorage.getItem("mercurySelectedPlan");
    const loginLink = document.querySelector('a[href="/login.html"]');

    if (loginLink && ["starter", "business"].includes(selectedPlan)) {
        loginLink.href = `/login.html?plan=${selectedPlan}`;
    }

    if (!apiKey) {
        keyElement.textContent = "No API key available.";
        copyButton.disabled = true;
        return;
    }

    keyElement.textContent = apiKey;

    copyButton.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(apiKey);
            message.textContent = "API key copied.";
            message.style.color = "#244e70";
        } catch {
            message.textContent =
                "Unable to copy. Select and copy the key manually.";
        }
    });
});

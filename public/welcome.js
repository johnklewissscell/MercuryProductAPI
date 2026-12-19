
document.addEventListener("DOMContentLoaded", () => {
    const apiKey = sessionStorage.getItem("mercuryNewApiKey");

    const keyElement = document.getElementById("apiKey");
    const copyButton = document.getElementById("copyKey");
    const message = document.getElementById("message");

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
            message.textContent = "Unable to copy. Select and copy the key manually.";
        }
    });
});

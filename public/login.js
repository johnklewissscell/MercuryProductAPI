
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("loginForm");
    const message = document.getElementById("message");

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

            window.location.href = "/dashboard";

        } catch (error) {
            message.textContent = "Unable to connect to Mercury.";
            console.error(error);
        }
    });
});

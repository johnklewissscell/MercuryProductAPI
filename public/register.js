document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("registerForm");
  const message = document.getElementById("message");

  const params = new URLSearchParams(window.location.search);
  const selectedPlan = params.get("plan");

  const validPlans = ["starter", "business"];

  if (validPlans.includes(selectedPlan)) {
    sessionStorage.setItem("mercurySelectedPlan", selectedPlan);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    message.style.color = "#66717a";
    message.textContent = "Creating your account...";

    try {
      const response = await fetch("/api/v1/customers/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          name: document.getElementById("name").value.trim(),
          email: document.getElementById("email").value.trim(),
          password: document.getElementById("password").value,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        message.style.color = "#a13c35";
        message.textContent = data.error || "Registration failed.";
        return;
      }

      sessionStorage.setItem("mercuryNewApiKey", data.apiKey);
      const loginLink = document.getElementById("loginLink");

      if (loginLink && validPlans.includes(selectedPlan)) {
        loginLink.href = `/login.html?plan=${selectedPlan}`;
      }

      window.location.href = "/welcome.html";
    } catch (error) {
      message.style.color = "#a13c35";
      message.textContent = "Unable to connect to Mercury.";
      console.error(error);
    }
  });
});

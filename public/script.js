
// Mercury — Frontend interactions

document.addEventListener("DOMContentLoaded", () => {

    // Smooth scrolling for internal navigation
    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener("click", event => {
            const target = document.querySelector(
                link.getAttribute("href")
            );

            if (target) {
                event.preventDefault();

                target.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            }
        });
    });

    // Highlight the current section in the navigation
    const sections = document.querySelectorAll(
        "#product, #pricing, #documentation"
    );

    const navLinks = document.querySelectorAll(
        'nav a[href^="#"]'
    );

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                navLinks.forEach(link => {
                    link.classList.toggle(
                        "active",
                        link.getAttribute("href") === `#${entry.target.id}`
                    );
                });
            }
        });
    }, {
        threshold: 0.25
    });

    sections.forEach(section => observer.observe(section));

});

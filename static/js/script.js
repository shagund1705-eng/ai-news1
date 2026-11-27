
let allNews = [];
let selectedCategory = "All";

async function loadNews() {
    const container = document.getElementById("newsContainer");

    container.innerHTML = `
        <div class="loading-message">
            <span>✦</span>
            <p>Loading latest news...</p>
        </div>
    `;

    try {
        const response = await fetch("/api/news");
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to fetch news");
        }

        allNews = data.articles || [];
        displayNews();

    } catch (error) {
        console.error(error);

        container.innerHTML = `
            <div class="loading-message">
                <p>${escapeHTML(error.message)}</p>
                <button onclick="loadNews()">Try Again</button>
            </div>
        `;
    }
}

function displayNews() {
    const container = document.getElementById("newsContainer");

    const search = document.getElementById("searchInput")
        .value.toLowerCase();

    const filteredNews = allNews
        .map((article, originalIndex) => ({
            article,
            originalIndex
        }))
        .filter(({ article }) => {
            const matchesSearch =
                article.title.toLowerCase().includes(search) ||
                article.description.toLowerCase().includes(search);

            const matchesCategory =
                selectedCategory === "All" ||
                article.category === selectedCategory;

            return matchesSearch && matchesCategory;
        });

    if (filteredNews.length === 0) {
        container.innerHTML = `
            <div class="loading-message">
                No news articles found.
            </div>
        `;
        return;
    }

    container.innerHTML = filteredNews.map(({ article, originalIndex }) => `
        <article class="news-card">

            <div class="news-meta">
                <span class="news-category">
                    ${escapeHTML(article.category)}
                </span>

                <span class="news-time">
                    ${escapeHTML(article.published)}
                </span>
            </div>

            <h3>${escapeHTML(article.title)}</h3>

            <p>${escapeHTML(article.description)}</p>

            <div class="ai-summary">
                <strong>✦ AI SUMMARY</strong>

                <p id="summary-${originalIndex}">
                    ${article.summary
                        ? escapeHTML(article.summary)
                        : "Click below to generate an AI summary."}
                </p>

                <button class="filter-btn"
                    onclick="generateSummary(${originalIndex})">
                    ✦ Generate AI Summary
                </button>
            </div>

            <a class="read-more"
               href="${safeURL(article.link)}"
               target="_blank"
               rel="noopener noreferrer">
               Read Full Article ↗
            </a>

        </article>
    `).join("");
}

async function generateSummary(index) {
    const article = allNews[index];
    const summaryElement = document.getElementById(`summary-${index}`);

    if (!article || !summaryElement) {
        return;
    }

    summaryElement.textContent =
        "Gemini is generating your summary...";

    try {
        const response = await fetch("/api/summarize", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                title: article.title,
                description: article.description
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Summary generation failed"
            );
        }

        article.summary = data.summary;
        summaryElement.textContent = data.summary;

    } catch (error) {
        summaryElement.textContent = error.message;
        console.error("Summary error:", error);
    }
}

function escapeHTML(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function safeURL(value) {
    try {
        const url = new URL(value);

        if (
            url.protocol === "https:" ||
            url.protocol === "http:"
        ) {
            return escapeHTML(url.href);
        }

    } catch (error) {
        console.error("Invalid article URL");
    }

    return "#";
}

// Search functionality
document.getElementById("searchInput")
    .addEventListener("input", displayNews);

// Category filters
document.querySelectorAll(".filter-btn[data-category]")
    .forEach(button => {
        button.addEventListener("click", () => {

            document.querySelectorAll(".filter-btn[data-category]")
                .forEach(btn => btn.classList.remove("active"));

            button.classList.add("active");

            selectedCategory = button.dataset.category;

            displayNews();
        });
    });

// Make functions accessible to HTML onclick attributes
window.generateSummary = generateSummary;
window.loadNews = loadNews;

// Start application
loadNews();

(function () {
  "use strict";
  function validAggregate(value) {
    return value && value["@type"] === "AggregateRating"
      && Number.isInteger(value.ratingCount) && value.ratingCount > 0
      && typeof value.ratingValue === "number" && Number.isFinite(value.ratingValue)
      && value.ratingValue >= 1 && value.ratingValue <= 5
      && value.bestRating === 5 && value.worstRating === 1;
  }
  function structuredReviews(reviews) {
    if (!Array.isArray(reviews)) return [];
    return reviews.filter(review => review && Number.isInteger(review.rating)
      && review.rating >= 1 && review.rating <= 5
      && typeof review.author === "string" && review.author.trim()
      && typeof review.body === "string" && review.body.trim())
      .map(review => {
        const result = {
          "@type": "Review",
          author: { "@type": "Person", name: review.author.trim() },
          reviewBody: review.body,
          reviewRating: { "@type": "Rating", ratingValue: review.rating, bestRating: 5, worstRating: 1 }
        };
        if (typeof review.title === "string" && review.title.trim()) result.name = review.title;
        if (typeof review.createdAt === "string" && /^\d{4}-\d{2}-\d{2}/.test(review.createdAt)) {
          result.datePublished = review.createdAt.slice(0, 10);
        }
        return result;
      });
  }
  function withAggregateRating(data, aggregate, reviews = []) {
    const copy = JSON.parse(JSON.stringify(data));
    const reviewData = structuredReviews(reviews);
    const visit = (node) => {
      if (!node || typeof node !== "object") return;
      if (["Product", "ProductGroup"].includes(node["@type"]) && node.name === "eHive One") {
        if (validAggregate(aggregate)) {
          node.aggregateRating = aggregate;
          if (reviewData.length) node.review = reviewData;
          else delete node.review;
        } else {
          delete node.aggregateRating;
          delete node.review;
        }
      }
      if (Array.isArray(node)) node.forEach(visit);
      else Object.values(node).forEach(visit);
    };
    visit(copy);
    return copy;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validAggregate, structuredReviews, withAggregateRating };
    return;
  }
  const section = document.querySelector("[data-product-ratings]");
  if (!section) return;
  fetch("https://ehive-ai-worker.ehive.workers.dev/product-ratings")
    .then(response => {
      if (!response.ok) throw new Error("Bewertungen nicht verfügbar");
      return response.json();
    })
    .then(data => {
      if (!validAggregate(data.aggregateRating)) throw new Error("Keine Bewertungen verfügbar");
      const aggregate = data.aggregateRating;
      const summary = section.querySelector("[data-product-rating-summary]");
      const list = section.querySelector("[data-product-rating-reviews]");
      summary.textContent = `${aggregate.ratingValue.toLocaleString("de-DE", { maximumFractionDigits: 2 })} von 5 Sternen aus ${aggregate.ratingCount} ${aggregate.ratingCount === 1 ? "Bewertung" : "Bewertungen"} für eHive One.`;
      const reviews = structuredReviews(data.reviews);
      list.replaceChildren();
      for (const review of reviews) {
        const article = document.createElement("article");
        article.className = "info-card";
        const heading = document.createElement("h3");
        heading.textContent = review.name || "Bewertung für eHive One";
        const author = document.createElement("p");
        author.textContent = `${review.author.name} · ${review.reviewRating.ratingValue} von 5 Sternen`;
        const body = document.createElement("p");
        body.textContent = review.reviewBody;
        article.append(heading, author, body);
        list.appendChild(article);
      }
      section.hidden = false;
      document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
        try {
          script.textContent = JSON.stringify(withAggregateRating(JSON.parse(script.textContent), aggregate, data.reviews));
        } catch (_) { /* Leave unrelated structured data unchanged. */ }
      });
    })
    .catch(() => {
      section.querySelector("[data-product-rating-summary]").textContent = "Die Bewertungen können gerade nicht geladen werden. Bitte versuche es später erneut.";
      section.hidden = false;
    });
})();

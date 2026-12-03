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

  section.addEventListener("system-reports-loaded", async ({ detail: reports }) => {
    const reviews = reports.map(report => ({
      author: report.displayName,
      title: report.title,
      body: report.report,
      rating: report.rating,
      createdAt: report.createdAt
    }));
    const visibleRatings = structuredReviews(reviews);
    if (!visibleRatings.length) return;

    try {
      let aggregate;
      if (["localhost", "127.0.0.1"].includes(location.hostname)) {
        const ratingCount = visibleRatings.length;
        const total = visibleRatings.reduce((sum, review) => sum + review.reviewRating.ratingValue, 0);
        aggregate = { "@type": "AggregateRating", ratingValue: total / ratingCount, ratingCount, bestRating: 5, worstRating: 1 };
      } else {
        const response = await fetch("https://ehive-ai-worker.ehive.workers.dev/product-ratings");
        if (!response.ok) return;
        const data = await response.json();
        aggregate = data.aggregateRating;
      }
      if (!validAggregate(aggregate)) return;

      const summary = section.querySelector("[data-product-rating-summary]");
      const ratingValue = aggregate.ratingValue.toLocaleString("de-DE", { maximumFractionDigits: 2 });
      const label = aggregate.ratingCount === 1 ? "Bewertung" : "Bewertungen";
      summary.textContent = `${ratingValue} von 5 Sternen aus ${aggregate.ratingCount} ${label} für eHive One.`;
      summary.hidden = false;
      document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
        try {
          script.textContent = JSON.stringify(withAggregateRating(JSON.parse(script.textContent), aggregate, reviews));
        } catch (_) { /* Leave unrelated structured data unchanged. */ }
      });
    } catch (_) {
      // The report cards remain available when the rating summary cannot be loaded.
    }
  });
})();

import { renderDynamicHtml } from "../lib/portfolio.mjs";

export default function handler(req, res) {
  const route =
    typeof req.query.route === "string"
      ? req.query.route
      : req.url.split("?")[0] || "/";
  const html = renderDynamicHtml(route);

  if (!html) {
    res.status(404).setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("404 " + route);
    return;
  }

  res.status(200).setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  res.end(html);
}

import { renderDynamicNextData } from "../lib/portfolio.mjs";

export default function handler(req, res) {
  const target =
    typeof req.query.path === "string"
      ? req.query.path
      : req.url.split("?")[0] || "";
  const json = renderDynamicNextData(target);

  if (!json) {
    res.status(404).setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("404 " + target);
    return;
  }

  res.status(200).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  res.end(json);
}

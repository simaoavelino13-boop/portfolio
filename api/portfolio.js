import { loadPortfolioData } from "../lib/portfolio.mjs";

export default function handler(req, res) {
  const data = loadPortfolioData();
  res.status(200).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  res.end(JSON.stringify(data, null, 2));
}

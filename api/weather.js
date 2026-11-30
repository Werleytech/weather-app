// Vercel serverless function: GET /api/weather?endpoint=weather|forecast&q=City
//                          or GET /api/weather?endpoint=weather|forecast&lat=..&lon=..
//
// Adds the OpenWeatherMap API key on the server, so the key never reaches the browser.
// Set OPENWEATHER_API_KEY in the Vercel project's Environment Variables.

const OWM_BASE = "https://api.openweathermap.org/data/2.5";
const ALLOWED_ENDPOINTS = new Set(["weather", "forecast"]);

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");

  if (req.method !== "GET") {
    res.status(405).send(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) {
    res.status(503).send(JSON.stringify({ error: "Server is missing OPENWEATHER_API_KEY" }));
    return;
  }

  const { endpoint, q, lat, lon } = req.query;
  if (!ALLOWED_ENDPOINTS.has(endpoint)) {
    res.status(400).send(JSON.stringify({ error: "endpoint must be 'weather' or 'forecast'" }));
    return;
  }

  // Always fetch metric; the front end converts units for display.
  const params = new URLSearchParams({ units: "metric", appid: key });
  if (typeof q === "string" && q.trim()) {
    params.set("q", q.trim().slice(0, 100));
  } else if (isFinite(Number(lat)) && isFinite(Number(lon)) && lat !== "" && lon !== "") {
    params.set("lat", String(Number(lat)));
    params.set("lon", String(Number(lon)));
  } else {
    res.status(400).send(JSON.stringify({ error: "Provide a city (q) or coordinates (lat, lon)" }));
    return;
  }

  try {
    const upstream = await fetch(`${OWM_BASE}/${endpoint}?${params}`);
    const body = await upstream.text();
    // Let Vercel's CDN cache identical lookups for 10 minutes to save API calls.
    if (upstream.ok) res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=60");
    res.status(upstream.status).send(body);
  } catch {
    res.status(502).send(JSON.stringify({ error: "Could not reach OpenWeatherMap" }));
  }
};

# Weather App

A responsive weather app that shows current conditions and a 5-day forecast for any city, using the [OpenWeatherMap API](https://openweathermap.org/api).

**Live demo:** _coming soon on Vercel_

<!-- Add a screenshot: save one as screenshot.png in this folder and uncomment the line below -->
<!-- ![Weather App screenshot](screenshot.png) -->

## Features

- Search any city, or use your current location
- Current temperature, "feels like", humidity, wind, and daily high/low
- 5-day forecast built by grouping OpenWeatherMap's 3-hour readings into daily summaries
- Switch between °F and °C instantly, without a new API call
- Background color changes with the weather (clear, clouds, rain, snow, night…)
- Recent searches saved in the browser
- Clear error messages for bad city names, invalid keys, and rate limits
- Works on phones and desktops

## Built with

- HTML, CSS, and vanilla JavaScript (no frameworks)
- OpenWeatherMap Current Weather and 5-Day Forecast APIs
- `fetch` with `async`/`await`, and the browser Geolocation API
- `localStorage` for settings and recent searches
- A Vercel serverless function (`api/weather.js`) that keeps the API key on the server

## Run it locally

1. Get a free API key at [openweathermap.org](https://home.openweathermap.org/api_keys). New keys can take up to 2 hours to activate.
2. Clone the repo:
   ```bash
   git clone https://github.com/Werleytech/weather-app.git
   cd weather-app
   ```
3. Add your key, using either option:
   - **Option A:** Copy `config.example.js` to `config.js` and paste your key in. `config.js` is git-ignored, so it never gets committed.
   - **Option B:** Open the app and paste your key when it asks. It's saved only in your browser.
4. Open `index.html` in your browser, or run a small local server:
   ```bash
   python3 -m http.server 8000
   ```
   then visit http://localhost:8000.

## How it works

- `app.js` requests current weather and the forecast in parallel with `Promise.all`.
- All data is fetched in metric units. Conversion to °F and mph happens at display time, so toggling units is instant.
- The forecast endpoint returns 40 readings, one every 3 hours. The app groups them by the city's local date, using the city's UTC offset from the API, then takes each day's min/max temperature and the reading closest to noon for the icon.

## API key safety

The API key is never in the code or the repository.

- **Deployed:** the front end calls `/api/weather`, a serverless function on Vercel. The function reads the key from an environment variable (`OPENWEATHER_API_KEY`), adds it to the request, and forwards it to OpenWeatherMap. The browser never sees the key. The function only allows the two endpoints the app uses and caches results for 10 minutes to save API calls.
- **Locally:** use `config.js` (git-ignored) or paste a key into the app, as described above.

## Deploy your own

1. Import this repo into [Vercel](https://vercel.com/new). No build settings are needed.
2. In the project's **Settings → Environment Variables**, add `OPENWEATHER_API_KEY` with your key.
3. Redeploy.

## Possible next steps

- Hourly forecast chart for the next 24 hours
- City autocomplete with the OpenWeatherMap Geocoding API

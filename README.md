# Weather App

A responsive weather app that shows current conditions and a 5-day forecast for any city, using the [OpenWeatherMap API](https://openweathermap.org/api).

**Live demo:** https://werleytech.github.io/weather-app/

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

The key is never stored in the repository. Since this is a front-end-only app, any key used in the browser is visible to that user, so the live demo asks each visitor for their own key rather than shipping one.

## Possible next steps

- Hourly forecast chart for the next 24 hours
- City autocomplete with the OpenWeatherMap Geocoding API
- A small backend proxy to hide the API key

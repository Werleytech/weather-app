// Weather App — current conditions + 5-day forecast from the OpenWeatherMap API.

const API_BASE = "https://api.openweathermap.org/data/2.5";
const PROXY_URL = "/api/weather";
const DEFAULT_CITY = "New York";
const ICON_URL =(code) => `https://openweathermap.org/img/wn/${code}@2x.png`;

const STORAGE = {
  key: "weather-app:api-key",
  units: "weather-app:units",
  recent: "weather-app:recent",
  lastCity: "weather-app:last-city",
};
const MAX_RECENT = 5;

const $ = (id) => document.getElementById(id);
const els = {
  form: $("search-form"),
  input: $("city-input"),
  locate: $("locate-btn"),
  unitToggle: $("unit-toggle"),
  recent: $("recent"),
  status: $("status"),
  current: $("current"),
  cityName: $("city-name"),
  localTime: $("local-time"),
  icon: $("current-icon"),
  temp: $("current-temp"),
  desc: $("current-desc"),
  feels: $("feels-like"),
  humidity: $("humidity"),
  wind: $("wind"),
  highLow: $("high-low"),
  forecastSection: $("forecast-section"),
  forecast: $("forecast"),
  changeKey: $("change-key"),
  keyDialog: $("key-dialog"),
  keyForm: $("key-form"),
  keyInput: $("key-input"),
  keyCancel: $("key-cancel"),
};

// ---------- Storage helpers (localStorage can throw in private windows) ----------
const store = {
  get(name, fallback = null) {
    try {
      const value = localStorage.getItem(name);
      return value === null ? fallback : JSON.parse(value);
    } catch {
      return fallback;
    }
  },
  set(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  },
};

// ---------- State ----------
const state = {
  units: store.get(STORAGE.units, "imperial"), // "imperial" (°F) or "metric" (°C)
  recent: store.get(STORAGE.recent, []),
  data: null, // last successful { current, forecast } response, kept in metric
};

// ---------- API key ----------
function getApiKey() {
  const fromConfig = window.CONFIG && window.CONFIG.OPENWEATHER_API_KEY;
  if (fromConfig && fromConfig !== "YOUR_API_KEY_HERE") return fromConfig;
  return store.get(STORAGE.key);
}

function askForKey() {
  els.keyInput.value = store.get(STORAGE.key) || "";
  if (typeof els.keyDialog.showModal === "function") {
    els.keyDialog.showModal();
  } else {
    const key = window.prompt("Paste your OpenWeatherMap API key:");
    if (key) saveKey(key);
  }
}

function saveKey(key) {
  store.set(STORAGE.key, key.trim());
  setStatus("API key saved. Search for a city to get started.");
}

// ---------- Fetching ----------
class WeatherError extends Error {}

// Two ways to reach OpenWeatherMap:
//  1. With a local key (config.js or one saved in this browser), call the API directly.
//  2. Otherwise, call our own serverless proxy (api/weather.js on Vercel), which adds
//     the key on the server so it never reaches the browser.
async function request(endpoint, params) {
  const key = getApiKey();
  let res;

  if (key) {
    // Always fetch metric; unit conversion happens on display so toggling is instant.
    const query = new URLSearchParams({ ...params, units: "metric", appid: key });
    res = await fetch(`${API_BASE}/${endpoint}?${query}`);
  } else {
    const query = new URLSearchParams({ ...params, endpoint });
    try {
      res = await fetch(`${PROXY_URL}?${query}`);
    } catch {
      res = null;
    }
    // No proxy here (e.g. opened as a local file or on GitHub Pages): fall back to asking for a key.
    const isJson = res && (res.headers.get("content-type") || "").includes("application/json");
    if (!res || !isJson || res.status === 503) {
      askForKey();
      throw new WeatherError("Add an OpenWeatherMap API key to search.");
    }
  }

  if (res.status === 401) {
    throw new WeatherError(
      key
        ? "That API key was rejected. New keys can take up to 2 hours to activate — or click “Change API key”."
        : "The weather service rejected the server's API key. Try again later."
    );
  }
  if (res.status === 404) throw new WeatherError("City not found. Check the spelling and try again.");
  if (res.status === 429) throw new WeatherError("Too many requests. Wait a minute and try again.");
  if (!res.ok) throw new WeatherError(`Something went wrong (error ${res.status}).`);
  return res.json();
}

async function loadWeather(params, label) {
  setStatus(`Loading ${label}…`);
  setBusy(true);
  try {
    const [current, forecast] = await Promise.all([
      request("weather", params),
      request("forecast", params),
    ]);
    state.data = { current, forecast };
    render();
    setStatus("");
    const cityLabel = `${current.name}${current.sys.country ? ", " + current.sys.country : ""}`;
    addRecent(cityLabel);
    store.set(STORAGE.lastCity, cityLabel);
  } catch (err) {
    const message = err instanceof WeatherError ? err.message : "Couldn't reach the weather service. Check your connection.";
    setStatus(message, true);
  } finally {
    setBusy(false);
  }
}

function searchCity(city) {
  const name = city.trim();
  if (!name) return;
  loadWeather({ q: name }, name);
}

function searchByLocation() {
  if (!navigator.geolocation) {
    setStatus("Your browser doesn't support location lookup.", true);
    return;
  }
  setStatus("Finding your location…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => loadWeather({ lat: coords.latitude, lon: coords.longitude }, "your location"),
    () => setStatus("Location access was denied. Search for a city instead.", true),
    { timeout: 10000 }
  );
}

// ---------- Unit conversion & formatting ----------
const toF = (c) => (c * 9) / 5 + 32;

function formatTemp(celsius) {
  const value = state.units === "imperial" ? toF(celsius) : celsius;
  return `${Math.round(value)}°`;
}

function formatWind(metersPerSec) {
  return state.units === "imperial"
    ? `${Math.round(metersPerSec * 2.23694)} mph`
    : `${Math.round(metersPerSec * 3.6)} km/h`;
}

// OpenWeatherMap gives Unix seconds plus the city's UTC offset in seconds.
// Shifting by the offset and reading the UTC fields gives the city's local time.
function cityDate(unixSeconds, offsetSeconds) {
  return new Date((unixSeconds + offsetSeconds) * 1000);
}

function formatLocalTime(unixSeconds, offsetSeconds) {
  return cityDate(unixSeconds, offsetSeconds).toLocaleString("en-US", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

// ---------- Forecast grouping ----------
// The free forecast endpoint returns 40 entries, one every 3 hours.
// Group them by the city's local date and summarize each day.
function summarizeDays(forecast) {
  const offset = forecast.city.timezone;
  const today = cityDate(Date.now() / 1000, offset).toISOString().slice(0, 10);
  const days = new Map();

  for (const entry of forecast.list) {
    const local = cityDate(entry.dt, offset);
    const dateKey = local.toISOString().slice(0, 10);
    if (dateKey === today) continue;

    if (!days.has(dateKey)) {
      days.set(dateKey, { date: local, min: Infinity, max: -Infinity, midday: entry, middayGap: Infinity });
    }
    const day = days.get(dateKey);
    day.min = Math.min(day.min, entry.main.temp_min);
    day.max = Math.max(day.max, entry.main.temp_max);

    // Use the reading closest to noon for the day's icon and description.
    const gap = Math.abs(local.getUTCHours() - 12);
    if (gap < day.middayGap) {
      day.midday = entry;
      day.middayGap = gap;
    }
  }
  return [...days.values()].slice(0, 5);
}

// ---------- Rendering ----------
function render() {
  if (!state.data) return;
  const { current, forecast } = state.data;
  const weather = current.weather[0];

  els.cityName.textContent = `${current.name}${current.sys.country ? ", " + current.sys.country : ""}`;
  els.localTime.textContent = formatLocalTime(current.dt, current.timezone);
  els.icon.src = ICON_URL(weather.icon);
  els.icon.alt = weather.description;
  els.temp.textContent = formatTemp(current.main.temp);
  els.desc.textContent = weather.description;
  els.feels.textContent = formatTemp(current.main.feels_like);
  els.humidity.textContent = `${current.main.humidity}%`;
  els.wind.textContent = formatWind(current.wind.speed);
  els.highLow.textContent = `${formatTemp(current.main.temp_max)} / ${formatTemp(current.main.temp_min)}`;
  els.current.classList.remove("hidden");

  els.forecast.replaceChildren(
    ...summarizeDays(forecast).map((day) => {
      const w = day.midday.weather[0];
      const li = document.createElement("li");

      const name = document.createElement("span");
      name.className = "day";
      name.textContent = day.date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });

      const img = document.createElement("img");
      img.src = ICON_URL(w.icon);
      img.alt = w.description;

      const desc = document.createElement("span");
      desc.className = "fdesc";
      desc.textContent = w.description;

      const temps = document.createElement("span");
      temps.className = "temps";
      temps.innerHTML = `<strong></strong><span class="lo"></span>`;
      temps.querySelector("strong").textContent = formatTemp(day.max);
      temps.querySelector(".lo").textContent = formatTemp(day.min);

      li.append(name, img, desc, temps);
      return li;
    })
  );
  els.forecastSection.classList.remove("hidden");

  applyTheme(weather);
}

function applyTheme(weather) {
  const isNight = weather.icon.endsWith("n");
  const condition = weather.main.toLowerCase();
  document.body.className = isNight && condition === "clear" ? "theme-night" : `theme-${condition}`;
}

function renderUnitToggle() {
  // The button shows the unit you'd switch TO.
  els.unitToggle.textContent = state.units === "imperial" ? "°C" : "°F";
  els.unitToggle.setAttribute(
    "aria-label",
    state.units === "imperial" ? "Switch to Celsius" : "Switch to Fahrenheit"
  );
}

function renderRecent() {
  els.recent.replaceChildren(
    ...state.recent.map((city) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = city;
      btn.addEventListener("click", () => searchCity(city));
      return btn;
    })
  );
}

function addRecent(city) {
  state.recent = [city, ...state.recent.filter((c) => c.toLowerCase() !== city.toLowerCase())].slice(0, MAX_RECENT);
  store.set(STORAGE.recent, state.recent);
  renderRecent();
}

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("error", isError && Boolean(message));
}

function setBusy(busy) {
  for (const btn of els.form.querySelectorAll("button")) btn.disabled = busy;
}

// ---------- Events ----------
els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  searchCity(els.input.value);
});

els.locate.addEventListener("click", searchByLocation);

els.unitToggle.addEventListener("click", () => {
  state.units = state.units === "imperial" ? "metric" : "imperial";
  store.set(STORAGE.units, state.units);
  renderUnitToggle();
  render();
});

els.changeKey.addEventListener("click", askForKey);

els.keyForm.addEventListener("submit", () => {
  const key = els.keyInput.value.trim();
  if (key) saveKey(key);
});

els.keyCancel.addEventListener("click", () => els.keyDialog.close());

// ---------- Start ----------
renderUnitToggle();
renderRecent();

// Show a city right away so visitors see the app working without typing anything.
searchCity(store.get(STORAGE.lastCity) || DEFAULT_CITY);

// api.js — the data layer. Every fetch call lives here, every response.ok
// check happens here, and the raw JSON from Open-Meteo is reshaped into
// plain objects before it leaves this file. render.js and main.js never
// touch a raw API response directly.

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

/**
 * Wraps fetch with the response.ok check the assignment asks for, and turns
 * both network failures and bad HTTP statuses into one consistent Error with
 * a message that's safe to show directly in the UI.
 */
async function getJSON(url, friendlyName) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(`Couldn't reach ${friendlyName}. Check your connection and try again.`);
  }
  if (!response.ok) {
    throw new Error(`${friendlyName} returned an error (status ${response.status}).`);
  }
  return response.json();
}

/**
 * Searches the Open-Meteo geocoding endpoint for a place name and reshapes
 * the results into the clean city shape the rest of the app uses.
 */
export async function searchCities(query) {
  const params = new URLSearchParams({ name: query, count: '6', language: 'en', format: 'json' });
  const data = await getJSON(`${GEOCODE_URL}?${params}`, 'the location search');
  const results = data?.results ?? [];

  return results.map((place) => {
    const { id, name, country, admin1, latitude, longitude, timezone } = place;
    return {
      id: `geo-${id}`,
      name,
      country: country ?? '—',
      admin1: admin1 ?? null,
      latitude,
      longitude,
      timezone: timezone ?? 'auto',
    };
  });
}

/**
 * Reshapes a raw Open-Meteo forecast payload into a clean object: a flat
 * `current` reading plus a `days` array for the forecast strip.
 */
function cleanForecast(raw) {
  const current = raw?.current ?? {};
  const daily = raw?.daily ?? {};
  const {
    temperature_2m: temp,
    relative_humidity_2m: humidity,
    wind_speed_10m: windSpeed,
    wind_direction_10m: windDirection,
    weather_code: code,
    is_day: isDay,
  } = current;

  const dates = daily.time ?? [];
  const days = dates.map((date, i) => ({
    date,
    max: daily.temperature_2m_max?.[i] ?? null,
    min: daily.temperature_2m_min?.[i] ?? null,
    code: daily.weather_code?.[i] ?? null,
    precipProbability: daily.precipitation_probability_max?.[i] ?? null,
  }));

  return {
    current: {
      temp: temp ?? null,
      humidity: humidity ?? null,
      windSpeed: windSpeed ?? null,
      windDirection: windDirection ?? null,
      code: code ?? null,
      isDay: isDay === 1,
    },
    days,
  };
}

/** Fetches current + 7-day forecast for one set of coordinates. */
export async function fetchForecast(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code,is_day',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max',
    timezone: 'auto',
  });
  const raw = await getJSON(`${FORECAST_URL}?${params}`, 'the weather service');
  return cleanForecast(raw);
}

/** Fetches current air quality readings for one set of coordinates. */
export async function fetchAirQuality(latitude, longitude) {
  const params = new URLSearchParams({ latitude, longitude, current: 'pm10,pm2_5,us_aqi' });
  const raw = await getJSON(`${AIR_QUALITY_URL}?${params}`, 'the air quality service');
  const { pm10, pm2_5: pm25, us_aqi: aqi } = raw?.current ?? {};
  return {
    pm10: pm10 ?? null,
    pm25: pm25 ?? null,
    aqi: aqi ?? null,
  };
}

/**
 * Loads forecasts for several cities in parallel with Promise.all. Each
 * city's failure is caught individually so one bad lookup doesn't blank out
 * the whole grid — the card just shows its own error state instead.
 */
export async function fetchManyForecasts(cities) {
  return Promise.all(
    cities.map(async (city) => {
      try {
        const forecast = await fetchForecast(city.latitude, city.longitude);
        return { ...city, forecast, error: null };
      } catch (err) {
        return { ...city, forecast: null, error: err.message };
      }
    })
  );
}

/**
 * Loads everything the detail view needs for one city. Forecast and air
 * quality come from two different endpoints with no dependency between
 * them, so Promise.all genuinely saves time here instead of waiting on two
 * sequential round trips. Air quality is treated as optional — Open-Meteo's
 * air quality coverage is thinner than its weather coverage, so a failure
 * there shouldn't block the rest of the detail view.
 */
export async function fetchCityDetails(city) {
  const [forecast, air] = await Promise.all([
    fetchForecast(city.latitude, city.longitude),
    fetchAirQuality(city.latitude, city.longitude).catch(() => null),
  ]);
  return { ...city, forecast, air };
}
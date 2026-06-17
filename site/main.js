// main.js — owns app state and wires DOM events to the data layer (api.js)
// and the render layer (render.js). No fetch calls and no DOM-building
// markup live here; this file just decides *when* things happen.

import { searchCities, fetchManyForecasts, fetchCityDetails } from './api.js';
import {
  renderGrid,
  renderDetail,
  renderStats,
  renderLoading,
  renderError,
  renderSuggestions,
} from './render.js';

// --- Small shared helpers -------------------------------------------------

/**
 * Returns a debounced version of `fn`. The wrapped function waits `delay`ms
 * after the *last* call before actually running — used on the search input
 * so we don't fire a network request on every keystroke.
 */
function debounce(fn, delay = 350) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

const FAVORITES_KEY = 'atlas-weather:favorites';

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveFavorites(favoriteSet) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favoriteSet]));
  } catch {
    // Storage can fail in private-browsing modes — favorites just won't
    // persist across reloads, which is an acceptable fallback.
  }
}

// Starter cities, loaded immediately on first visit so the grid never
// starts empty. Shaped exactly like the geocoding API's results so both
// can flow through the same rendering code.
const DEFAULT_CITIES = [
  { id: 'kigali', name: 'Kigali', country: 'Rwanda', latitude: -1.9441, longitude: 30.0619 },
  { id: 'london', name: 'London', country: 'United Kingdom', latitude: 51.5074, longitude: -0.1278 },
  { id: 'new-york', name: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006 },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503 },
  { id: 'sydney', name: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093 },
];

const appEl = document.getElementById('app');
const statsEl = document.getElementById('stats');
const suggestionsEl = document.getElementById('suggestions');
const searchInput = document.getElementById('search-input');
const searchForm = document.getElementById('search-form');
const filterButtons = [...document.querySelectorAll('.chip[data-filter]')];
const sortBtn = document.getElementById('sort-btn');

const state = {
  cities: [],
  favorites: loadFavorites(),
  filter: 'all', // 'all' | 'favorites'
  sortBy: 'name', // 'name' | 'temp'
  view: 'grid', // 'grid' | 'detail'
  selected: null,
};

function getVisibleCities() {
  let list = state.filter === 'favorites' ? state.cities.filter((c) => state.favorites.has(c.id)) : state.cities;

  return [...list].sort((a, b) => {
    if (state.sortBy === 'temp') {
      const tempA = typeof a.forecast?.current?.temp === 'number' ? a.forecast.current.temp : -Infinity;
      const tempB = typeof b.forecast?.current?.temp === 'number' ? b.forecast.current.temp : -Infinity;
      return tempB - tempA; // warmest first
    }
    return a.name.localeCompare(b.name);
  });
}

function renderApp() {
  if (state.view === 'detail' && state.selected) {
    document.body.classList.add('is-detail');
    renderDetail(appEl, state.selected, {
      isFavorite: state.favorites.has(state.selected.id),
      onBack: handleBack,
      onToggleFavorite: handleToggleFavorite,
    });
    return;
  }
  document.body.classList.remove('is-detail');
  renderStats(statsEl, state.cities);
  renderGrid(appEl, getVisibleCities(), {
    favorites: state.favorites,
    onSelect: handleSelectCity,
    onToggleFavorite: handleToggleFavorite,
  });
}

async function init() {
  renderLoading(appEl, 'Reading instruments across 5 cities…');
  try {
    state.cities = await fetchManyForecasts(DEFAULT_CITIES);
    renderApp();
  } catch (err) {
    renderError(appEl, err.message, init);
  }
}

async function handleSelectCity(city) {
  state.view = 'detail';
  document.body.classList.add('is-detail');
  renderLoading(appEl, `Pulling the full reading for ${city.name}…`);
  try {
    state.selected = await fetchCityDetails(city);
    renderApp();
  } catch (err) {
    renderError(appEl, err.message, () => handleSelectCity(city));
  }
}

function handleBack() {
  state.view = 'grid';
  state.selected = null;
  renderApp();
}

function handleToggleFavorite(cityId) {
  if (state.favorites.has(cityId)) {
    state.favorites.delete(cityId);
  } else {
    state.favorites.add(cityId);
  }
  saveFavorites(state.favorites);
  renderApp();
}

function isSameCity(a, b) {
  return a.id === b.id || (a.name === b.name && a.country === b.country);
}

async function addCity(place) {
  renderLoading(appEl, `Adding ${place.name}…`);
  try {
    const [withForecast] = await fetchManyForecasts([place]);
    state.cities = [...state.cities, withForecast];
    renderApp();
  } catch (err) {
    renderError(appEl, err.message, () => addCity(place));
  }
}

function handlePickSuggestion(place) {
  searchInput.value = '';
  suggestionsEl.innerHTML = '';
  const existing = state.cities.find((c) => isSameCity(c, place));
  if (existing) {
    handleSelectCity(existing);
    return;
  }
  addCity(place);
}

const runSearch = debounce(async (query) => {
  const trimmed = query.trim();
  if (!trimmed) {
    suggestionsEl.innerHTML = '';
    return;
  }
  try {
    const results = await searchCities(trimmed);
    if (results.length === 0) {
      suggestionsEl.innerHTML = `<p class="suggestions__empty">No matches for “${trimmed}”.</p>`;
      return;
    }
    renderSuggestions(suggestionsEl, results, { onPick: handlePickSuggestion });
  } catch (err) {
    suggestionsEl.innerHTML = `<p class="suggestions__error">${err.message}</p>`;
  }
}, 350);

searchInput.addEventListener('input', (e) => runSearch(e.target.value));
searchForm.addEventListener('submit', (e) => e.preventDefault());

document.addEventListener('click', (e) => {
  if (!suggestionsEl.contains(e.target) && e.target !== searchInput) {
    suggestionsEl.innerHTML = '';
  }
});

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.filter = btn.dataset.filter;
    filterButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
    renderApp();
  });
});

sortBtn.addEventListener('click', () => {
  state.sortBy = state.sortBy === 'name' ? 'temp' : 'name';
  sortBtn.textContent = state.sortBy === 'name' ? 'Sort: Name' : 'Sort: Temp';
  renderApp();
});

init();
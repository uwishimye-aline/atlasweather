// render.js — turns clean data objects (from api.js) into DOM nodes.
// Nothing in this file calls fetch; it only knows how to draw what it's
// handed and report user actions back up through the handler callbacks it
// receives.

// --- Formatting helpers -------------------------------------------------
// WMO weather codes (used by Open-Meteo) mapped to a human label and an
// icon key this file knows how to draw.

const WEATHER_CODES = {
  0: { label: 'Clear sky', icon: 'sun' },
  1: { label: 'Mostly clear', icon: 'sun' },
  2: { label: 'Partly cloudy', icon: 'cloud-sun' },
  3: { label: 'Overcast', icon: 'cloud' },
  45: { label: 'Fog', icon: 'fog' },
  48: { label: 'Freezing fog', icon: 'fog' },
  51: { label: 'Light drizzle', icon: 'drizzle' },
  53: { label: 'Drizzle', icon: 'drizzle' },
  55: { label: 'Dense drizzle', icon: 'drizzle' },
  56: { label: 'Freezing drizzle', icon: 'drizzle' },
  57: { label: 'Freezing drizzle', icon: 'drizzle' },
  61: { label: 'Light rain', icon: 'rain' },
  63: { label: 'Rain', icon: 'rain' },
  65: { label: 'Heavy rain', icon: 'rain' },
  66: { label: 'Freezing rain', icon: 'rain' },
  67: { label: 'Freezing rain', icon: 'rain' },
  71: { label: 'Light snow', icon: 'snow' },
  73: { label: 'Snow', icon: 'snow' },
  75: { label: 'Heavy snow', icon: 'snow' },
  77: { label: 'Snow grains', icon: 'snow' },
  80: { label: 'Rain showers', icon: 'rain' },
  81: { label: 'Rain showers', icon: 'rain' },
  82: { label: 'Violent showers', icon: 'rain' },
  85: { label: 'Snow showers', icon: 'snow' },
  86: { label: 'Snow showers', icon: 'snow' },
  95: { label: 'Thunderstorm', icon: 'storm' },
  96: { label: 'Thunderstorm, hail', icon: 'storm' },
  99: { label: 'Thunderstorm, hail', icon: 'storm' },
};

function describeWeather(code) {
  return WEATHER_CODES[code] ?? { label: 'Unknown', icon: 'cloud' };
}

function degToCompass(deg) {
  if (deg === null || deg === undefined || Number.isNaN(deg)) return '—';
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(deg / 45) % 8];
}

function formatTemp(value) {
  return typeof value === 'number' ? `${Math.round(value)}°` : '—';
}

// --- Icons -------------------------------------------------------------
// Small hand-drawn line icons (stroke=currentColor so they inherit each
// card's accent color) instead of an icon font or emoji set, to keep the
// "instrument panel" look consistent.

const ICONS = {
  sun: `<circle cx="12" cy="12" r="4.2"/><g stroke-linecap="round"><line x1="12" y1="1.5" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22.5"/><line x1="1.5" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22.5" y2="12"/><line x1="4.4" y1="4.4" x2="6.5" y2="6.5"/><line x1="17.5" y1="17.5" x2="19.6" y2="19.6"/><line x1="4.4" y1="19.6" x2="6.5" y2="17.5"/><line x1="17.5" y1="6.5" x2="19.6" y2="4.4"/></g>`,
  'cloud-sun': `<circle cx="8" cy="8" r="3" /><path d="M5 18.5h10.5a3.8 3.8 0 0 0 .5-7.56A5.2 5.2 0 0 0 6.2 13.1 3.5 3.5 0 0 0 5 18.5Z"/>`,
  cloud: `<path d="M6.5 18.5h11a3.8 3.8 0 0 0 .4-7.58A5.4 5.4 0 0 0 7.6 13.2a3.6 3.6 0 0 0-1.1 5.3Z"/>`,
  fog: `<path d="M6.5 14h11a3.4 3.4 0 0 0 .3-6.8 5 5 0 0 0-9.7 1.4A3.3 3.3 0 0 0 6.5 14Z"/><line x1="4" y1="18" x2="20" y2="18" stroke-linecap="round"/><line x1="7" y1="21" x2="17" y2="21" stroke-linecap="round"/>`,
  drizzle: `<path d="M6.5 12.5h11a3.4 3.4 0 0 0 .3-6.8 5 5 0 0 0-9.7 1.4A3.3 3.3 0 0 0 6.5 12.5Z"/><g stroke-linecap="round"><line x1="9" y1="17" x2="8" y2="20"/><line x1="13" y1="17" x2="12" y2="20"/><line x1="17" y1="17" x2="16" y2="20"/></g>`,
  rain: `<path d="M6.5 12h11a3.4 3.4 0 0 0 .3-6.8 5 5 0 0 0-9.7 1.4A3.3 3.3 0 0 0 6.5 12Z"/><g stroke-linecap="round"><line x1="8.5" y1="16" x2="7" y2="21.5"/><line x1="12.5" y1="16" x2="11" y2="21.5"/><line x1="16.5" y1="16" x2="15" y2="21.5"/></g>`,
  snow: `<path d="M6.5 11.5h11a3.4 3.4 0 0 0 .3-6.8 5 5 0 0 0-9.7 1.4A3.3 3.3 0 0 0 6.5 11.5Z"/><g stroke-linecap="round"><line x1="8" y1="16" x2="8" y2="21"/><line x1="5.7" y1="17.3" x2="10.3" y2="19.7"/><line x1="10.3" y1="17.3" x2="5.7" y2="19.7"/><line x1="16" y1="16" x2="16" y2="21"/><line x1="13.7" y1="17.3" x2="18.3" y2="19.7"/><line x1="18.3" y1="17.3" x2="13.7" y2="19.7"/></g>`,
  storm: `<path d="M6.5 11h11a3.4 3.4 0 0 0 .3-6.8 5 5 0 0 0-9.7 1.4A3.3 3.3 0 0 0 6.5 11Z"/><path d="M13 13l-3.4 5.4h3l-2 4.6 5.9-6.9h-3.2L15.6 13Z" fill="currentColor" stroke="none"/>`,
};

function iconSVG(key, size = 28) {
  const body = ICONS[key] ?? ICONS.cloud;
  return `<svg class="w-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">${body}</svg>`;
}

function compassSVG(degrees) {
  const has = typeof degrees === 'number' && !Number.isNaN(degrees);
  const rotation = has ? degrees : 0;
  return `
    <svg class="compass" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-opacity="0.35"/>
      <text x="32" y="10" class="compass-label" text-anchor="middle">N</text>
      <text x="56" y="35" class="compass-label" text-anchor="middle">E</text>
      <text x="32" y="60" class="compass-label" text-anchor="middle">S</text>
      <text x="8" y="35" class="compass-label" text-anchor="middle">W</text>
      <g transform="rotate(${rotation} 32 32)" style="${has ? '' : 'visibility:hidden'}">
        <line x1="32" y1="32" x2="32" y2="11" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
        <polygon points="32,7 28,15 36,15" fill="currentColor"/>
      </g>
    </svg>`;
}

// --- Small element helper -------------------------------------------------

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function clear(container) {
  container.innerHTML = '';
}

// --- Grid / cards -----------------------------------------------------

export function renderLoading(container, message = 'Reading instruments…') {
  clear(container);
  const panel = el('div', 'state-panel state-panel--loading');
  panel.innerHTML = `
    <div class="spinner" aria-hidden="true"></div>
    <p>${message}</p>
  `;
  panel.setAttribute('role', 'status');
  panel.setAttribute('aria-live', 'polite');
  container.appendChild(panel);
}

export function renderError(container, message, onRetry) {
  clear(container);
  const panel = el('div', 'state-panel state-panel--error');
  panel.setAttribute('role', 'alert');
  panel.innerHTML = `
    <p class="state-panel__eyebrow">Signal lost</p>
    <p>${message}</p>
  `;
  const retryBtn = el('button', 'btn btn--retry', 'Try again');
  retryBtn.type = 'button';
  retryBtn.addEventListener('click', onRetry);
  panel.appendChild(retryBtn);
  container.appendChild(panel);
}

export function renderEmpty(container, message) {
  clear(container);
  const panel = el('div', 'state-panel state-panel--empty');
  panel.innerHTML = `<p>${message}</p>`;
  container.appendChild(panel);
}

function createCard(cityData, { isFavorite, onSelect, onToggleFavorite }) {
  const card = el('article', 'card');
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `Open detailed forecast for ${cityData.name}`);

  if (cityData.error) {
    card.classList.add('card--error');
    card.innerHTML = `
      <header class="card__head">
        <h3>${cityData.name}</h3>
        <span class="card__country">${cityData.country}</span>
      </header>
      <p class="card__error-text">Couldn't load this reading.</p>
    `;
  } else {
    const { label, icon } = describeWeather(cityData.forecast?.current?.code);
    const today = cityData.forecast?.days?.[0];
    card.innerHTML = `
      <header class="card__head">
        <div>
          <h3>${cityData.name}</h3>
          <span class="card__country">${cityData.country}</span>
        </div>
        <button type="button" class="favorite-btn ${isFavorite ? 'is-active' : ''}" aria-pressed="${isFavorite}" aria-label="${isFavorite ? 'Remove from favorites' : 'Add to favorites'}">★</button>
      </header>
      <div class="card__reading">
        ${iconSVG(icon, 32)}
        <span class="card__temp">${formatTemp(cityData.forecast?.current?.temp)}</span>
      </div>
      <p class="card__condition">${label}</p>
      <p class="card__range">H ${formatTemp(today?.max)} · L ${formatTemp(today?.min)}</p>
    `;
  }

  card.addEventListener('click', (e) => {
    if (e.target.closest('.favorite-btn')) return;
    onSelect(cityData);
  });
  card.addEventListener('keydown', (e) => {
    // Only act when the card itself has focus — if a descendant like the
    // favorite button received the keydown, let its own click handler
    // deal with it instead of also selecting the card.
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(cityData);
    }
  });

  const favBtn = card.querySelector('.favorite-btn');
  if (favBtn) {
    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onToggleFavorite(cityData.id);
    });
  }

  return card;
}

export function renderGrid(container, cities, { favorites, onSelect, onToggleFavorite }) {
  clear(container);
  if (cities.length === 0) {
    renderEmpty(container, 'No cities match your filters yet.');
    return;
  }
  const grid = el('div', 'grid');
  cities.forEach((city) => {
    grid.appendChild(createCard(city, { isFavorite: favorites.has(city.id), onSelect, onToggleFavorite }));
  });
  container.appendChild(grid);
}

export function renderStats(container, cities) {
  clear(container);
  const valid = cities.filter((c) => !c.error && typeof c.forecast?.current?.temp === 'number');
  if (valid.length === 0) {
    container.appendChild(el('p', 'stats__empty', 'Stats will appear once readings come in.'));
    return;
  }

  const total = valid.reduce((sum, c) => sum + c.forecast.current.temp, 0);
  const average = total / valid.length;
  const hottest = valid.reduce((max, c) => (c.forecast.current.temp > max.forecast.current.temp ? c : max));
  const coldest = valid.reduce((min, c) => (c.forecast.current.temp < min.forecast.current.temp ? c : min));

  const stats = [
    { label: 'Average', value: formatTemp(average), sub: `${valid.length} cities tracked` },
    { label: 'Warmest', value: formatTemp(hottest.forecast.current.temp), sub: hottest.name },
    { label: 'Coolest', value: formatTemp(coldest.forecast.current.temp), sub: coldest.name },
  ];

  stats.forEach((stat) => {
    const tile = el('div', 'stat-tile');
    tile.innerHTML = `
      <span class="stat-tile__value">${stat.value}</span>
      <span class="stat-tile__label">${stat.label}</span>
      <span class="stat-tile__sub">${stat.sub}</span>
    `;
    container.appendChild(tile);
  });
}

// --- Detail view --------------------------------------------------------

function dayCard(day) {
  const { label, icon } = describeWeather(day.code);
  const weekday = day.date ? new Date(day.date).toLocaleDateString(undefined, { weekday: 'short' }) : '—';
  const node = el('div', 'day-card');
  node.innerHTML = `
    <span class="day-card__weekday">${weekday}</span>
    ${iconSVG(icon, 24)}
    <span class="day-card__range">${formatTemp(day.max)} / ${formatTemp(day.min)}</span>
    <span class="day-card__precip">${day.precipProbability ?? 0}% rain</span>
  `;
  node.title = label;
  return node;
}

function airQualityBlock(air) {
  if (!air) {
    return `<p class="air-quality__unavailable">Air quality data isn't available for this location right now.</p>`;
  }
  const { pm25, pm10, aqi } = air;
  return `
    <div class="air-quality__grid">
      <div><span class="air-quality__value">${aqi ?? '—'}</span><span class="air-quality__label">US AQI</span></div>
      <div><span class="air-quality__value">${pm25 ?? '—'}</span><span class="air-quality__label">PM2.5 µg/m³</span></div>
      <div><span class="air-quality__value">${pm10 ?? '—'}</span><span class="air-quality__label">PM10 µg/m³</span></div>
    </div>
  `;
}

export function renderDetail(container, cityDetail, { isFavorite, onBack, onToggleFavorite }) {
  clear(container);
  const { current, days } = cityDetail.forecast ?? { current: {}, days: [] };
  const { label, icon } = describeWeather(current.code);

  const panel = el('div', 'detail');
  panel.innerHTML = `
    <div class="detail__top">
      <button type="button" class="btn btn--back">&larr; Back to dashboard</button>
      <button type="button" class="favorite-btn ${isFavorite ? 'is-active' : ''}" aria-pressed="${isFavorite}" aria-label="${isFavorite ? 'Remove from favorites' : 'Add to favorites'}">★</button>
    </div>
    <header class="detail__head">
      <p class="detail__eyebrow">${cityDetail.country}${cityDetail.admin1 ? ` · ${cityDetail.admin1}` : ''}</p>
      <h2>${cityDetail.name}</h2>
    </header>
    <section class="detail__current">
      <div class="detail__reading">
        ${iconSVG(icon, 56)}
        <span class="detail__temp">${formatTemp(current.temp)}</span>
      </div>
      <div class="detail__meta">
        <p class="detail__condition">${label}</p>
        <p>Humidity ${current.humidity ?? '—'}%</p>
        <p>Wind ${current.windSpeed ?? '—'} km/h · ${degToCompass(current.windDirection)}</p>
      </div>
      <div class="detail__compass">
        ${compassSVG(current.windDirection)}
        <span>Wind direction</span>
      </div>
    </section>
    <section class="detail__forecast">
      <h3>7-day outlook</h3>
      <div class="day-strip"></div>
    </section>
    <section class="detail__air">
      <h3>Air quality</h3>
      ${airQualityBlock(cityDetail.air)}
    </section>
  `;

  const strip = panel.querySelector('.day-strip');
  days.forEach((day) => strip.appendChild(dayCard(day)));

  panel.querySelector('.btn--back').addEventListener('click', onBack);
  panel.querySelector('.favorite-btn').addEventListener('click', () => onToggleFavorite(cityDetail.id));

  container.appendChild(panel);
}

// --- Search suggestions ---------------------------------------------------

export function renderSuggestions(container, results, { onPick }) {
  clear(container);
  if (results.length === 0) return;
  const list = el('ul', 'suggestions');
  results.forEach((place) => {
    const item = el('li');
    const button = el('button', 'suggestions__item', `${place.name}${place.admin1 ? `, ${place.admin1}` : ''} <span>${place.country}</span>`);
    button.type = 'button';
    button.addEventListener('click', () => onPick(place));
    item.appendChild(button);
    list.appendChild(item);
  });
  container.appendChild(list);
}
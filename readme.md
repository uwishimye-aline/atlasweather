# Atlas — Weather Station

A weather dashboard for multiple cities, built using the Open-Meteo API (no API key needed).

## What it does

- Shows current weather and a 7-day forecast for 5 starting cities.
- Lets you search and add any city in the world.
- Click a city to see more details: temperature, wind, and air quality.
- Star cities as favorites (saved even after closing the browser).
- Sort cities by name or by temperature.
- Shows a loading message while fetching data, an error message with a retry button if something fails, and a message if a search finds nothing.

## API used

[Open-Meteo](https://open-meteo.com/) — a free weather API that needs no API key. It's used to:
- search for cities (geocoding),
- get the weather forecast,
- get air quality data.

## Project files
Atlas weather

├─ index.html

├─ /style.css

└─ site/

├─ api.js     (fetches data from the API)

├─ render.js  (builds the page content)

└─ main.js    (connects everything together)


## How to run it

Open a terminal in the project folder and run:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser. (You can't just double-click `index.html` — it won't work because the JavaScript files use `import`/`export`, which needs a server.)

## Deploying

Push the project to GitHub, then turn on **GitHub Pages** in the repo settings to get a live link.
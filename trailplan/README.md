# Trailplan

Plan a hike or camping trip in detail, in one page. Open it: https://brknue.github.io/Claude/trailplan/

- **Map & route**: open topographic maps (OpenTopoMap, OpenStreetMap, satellite) with the waymarked hiking trails drawn on top. Tap to add route points and the route follows real trails (BRouter). You can also draw straight lines, import a GPX file from any hiking app, or use a waymarked hiking route from OpenStreetMap. You get distance, ascent and descent, walking time (DIN 33466 with your own pace), and an elevation profile you can scrub along. Mark overnight stops to split the route into days. Mark your own places (camps, huts, water, parking). Find drinking water, campsites, huts, stations, parking and peaks in the map area. Export GPX or GeoJSON.
- **Weather**: a 16-day forecast for the trailhead, the highest point, the end and your camps, with an hourly table and the freezing level. You also get tips from the forecast (rain, storms, frost, heat, wind, when to start before sunset), plus links to the national weather service and avalanche bulletin of the country you picked.
- **Getting there**: the rail planner and app for the trip's country (Deutsche Bahn, ÖBB, SBB, NS, IDOS, SNCF, Trenitalia, Amtrak… 29 countries). Stations are filled in where the site supports it. On a phone the link opens the operator's app if it is installed. Search for stops near the trailhead, and get real connections from Transitous (open-source journey planner) for the way there and back. Also Google Maps, OSM directions, FlixBus and BlaBlaCar.
- **Trails & apps**: list the waymarked hiking routes nearby. Open your area in Google Maps, Komoot, AllTrails, Outdooractive, Mapy.com, Wikiloc, Waymarked Trails, OpenTopoMap or BRouter-Web.
- **Packing** with templates (day hike, hut-to-hut, camping, winter, plus your own). Weights cover total, base and consumables, and who carries what.
- **Itinerary** per day, which it can fill from the route stages and travel.
- **Food & water** per day, with a kcal and water guide.
- **Budget** with split and settle-up.
- **Group & safety**: emergency numbers per country, and a "leave your plan" text to send to someone at home.
- **Notes & to-dos** with suggested to-dos.
- **Fully customizable**: hide and reorder tabs. Edit, add or remove every app/website link (with placeholders like `{lat}`, `{from}`, `{date}`). Set your own pace, units (metric/imperial), routing profile, a custom map layer, the default country and home, and your own packing templates. Turn off any outside service.

Several trips, each with duplicate / export / import, and a printable trip sheet. Light and dark mode. Phone, tablet and computer.

## Privacy

No account, no cookies, no tracking, no third-party fonts. Trips are saved only in your browser (`localStorage`, key `trailplan.v1`). Use **Settings → Back up everything** to move them.

The page only contacts these open services, and only when you use the feature (each can be switched off in Settings):

| Service | Used for |
| --- | --- |
| tile.openstreetmap.org, OpenTopoMap, Waymarked Trails, Esri | map images |
| brouter.de | routing along trails |
| open-meteo.com | weather forecast and elevation |
| photon.komoot.io | place search |
| overpass-api.de | places and hiking routes from OpenStreetMap |
| api.transitous.org | train/bus connections |

Links to other apps (Google Maps, Komoot, rail operators…) only open when you tap them.

## Files

`index.html` (layout and styles), `app.js` (everything else), `data.js` (countries, rail planners, weather services, emergency numbers, default links, packing templates: edit it to change the defaults), `vendor/leaflet/` (Leaflet 1.9.4, BSD-2-Clause, bundled locally).

/* Trailplan — static catalogues: countries (rail apps, weather services, emergency numbers),
 * default link templates, packing templates. Everything here can be overridden in Settings.
 *
 * Link placeholders: {lat} {lon} {zoom} {name} {from} {to} {date} (YYYY-MM-DD) {dmy} (DD.MM.YYYY)
 *                    {time} (HH:MM) {flat} {flon} (origin) {tlat} {tlon} (destination) {country}
 */
window.TP_DATA = {
  countries: [
    { c: 'DE', n: 'Germany', cur: 'EUR', sos: '112', rescue: '112 (mountain rescue via 112)',
      rail: [{ n: 'Deutsche Bahn', app: 'DB Navigator', url: 'https://www.bahn.de/buchung/fahrplan/suche#sts=true&so={from}&zo={to}&hd={date}T{time}:00' }],
      wx: [{ n: 'DWD (German Weather Service)', url: 'https://www.dwd.de/' }], aval: 'https://www.lawinenwarndienst-bayern.de/' },
    { c: 'AT', n: 'Austria', cur: 'EUR', sos: '112', rescue: '140 (mountain rescue)',
      rail: [{ n: 'ÖBB Scotty', app: 'ÖBB / Scotty', url: 'https://fahrplan.oebb.at/bin/query.exe/dn?S={from}&Z={to}&date={dmy}&time={time}&start=1' }],
      wx: [{ n: 'GeoSphere Austria', url: 'https://www.geosphere.at/' }], aval: 'https://lawinen.report/' },
    { c: 'CH', n: 'Switzerland', cur: 'CHF', sos: '112', rescue: '1414 (Rega air rescue)',
      rail: [{ n: 'SBB', app: 'SBB Mobile', url: 'https://www.sbb.ch/en?von={from}&nach={to}&date={date}&time={time}' }],
      wx: [{ n: 'MeteoSwiss', url: 'https://www.meteoswiss.admin.ch/' }], aval: 'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation.html' },
    { c: 'FR', n: 'France', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'SNCF Connect', app: 'SNCF Connect', url: 'https://www.sncf-connect.com/' }],
      wx: [{ n: 'Météo-France (mountain)', url: 'https://meteofrance.com/meteo-montagne' }], aval: 'https://meteofrance.com/meteo-montagne' },
    { c: 'IT', n: 'Italy', cur: 'EUR', sos: '112', rescue: '112 (118 in some regions)',
      rail: [{ n: 'Trenitalia', app: 'Trenitalia', url: 'https://www.trenitalia.com/' }, { n: 'Italo', app: 'Italo Treno', url: 'https://www.italotreno.com/' }],
      wx: [{ n: 'Meteoam', url: 'https://www.meteoam.it/' }], aval: 'https://www.aineva.it/bollettino/' },
    { c: 'ES', n: 'Spain', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'Renfe', app: 'Renfe', url: 'https://www.renfe.com/' }], wx: [{ n: 'AEMET (mountain)', url: 'https://www.aemet.es/en/eltiempo/prediccion/montana' }] },
    { c: 'PT', n: 'Portugal', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'CP – Comboios de Portugal', app: 'CP', url: 'https://www.cp.pt/' }], wx: [{ n: 'IPMA', url: 'https://www.ipma.pt/' }] },
    { c: 'NL', n: 'Netherlands', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'NS', app: 'NS', url: 'https://www.ns.nl/en/journeyplanner/#/?vertrek={from}&aankomst={to}&type=vertrek&tijd={date}T{time}' }], wx: [{ n: 'KNMI', url: 'https://www.knmi.nl/' }] },
    { c: 'BE', n: 'Belgium', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'SNCB / NMBS', app: 'SNCB', url: 'https://www.belgiantrain.be/' }], wx: [{ n: 'RMI / KMI', url: 'https://www.meteo.be/' }] },
    { c: 'LU', n: 'Luxembourg', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'Mobiliteit.lu', app: 'Mobiliteit.lu', url: 'https://www.mobiliteit.lu/' }], wx: [{ n: 'Meteolux', url: 'https://www.meteolux.lu/' }] },
    { c: 'GB', n: 'United Kingdom', cur: 'GBP', sos: '999 / 112', rescue: '999 → Police → Mountain Rescue',
      rail: [{ n: 'National Rail', app: 'National Rail', url: 'https://www.nationalrail.co.uk/' }], wx: [{ n: 'Met Office (mountain)', url: 'https://www.metoffice.gov.uk/weather/specialist-forecasts/mountain' }, { n: 'MWIS', url: 'https://www.mwis.org.uk/' }] },
    { c: 'IE', n: 'Ireland', cur: 'EUR', sos: '112 / 999', rescue: '112 → Mountain Rescue',
      rail: [{ n: 'Irish Rail', app: 'Iarnród Éireann', url: 'https://www.irishrail.ie/' }], wx: [{ n: 'Met Éireann', url: 'https://www.met.ie/' }] },
    { c: 'DK', n: 'Denmark', cur: 'DKK', sos: '112', rescue: '112',
      rail: [{ n: 'Rejseplanen', app: 'Rejseplanen', url: 'https://www.rejseplanen.dk/' }, { n: 'DSB', app: 'DSB', url: 'https://www.dsb.dk/' }], wx: [{ n: 'DMI', url: 'https://www.dmi.dk/' }] },
    { c: 'SE', n: 'Sweden', cur: 'SEK', sos: '112', rescue: '112',
      rail: [{ n: 'SJ', app: 'SJ', url: 'https://www.sj.se/' }], wx: [{ n: 'SMHI', url: 'https://www.smhi.se/' }], aval: 'https://lavinprognoser.se/' },
    { c: 'NO', n: 'Norway', cur: 'NOK', sos: '112', rescue: '112',
      rail: [{ n: 'Entur', app: 'Entur', url: 'https://entur.no/' }, { n: 'Vy', app: 'Vy', url: 'https://www.vy.no/' }], wx: [{ n: 'Yr', url: 'https://www.yr.no/' }], aval: 'https://varsom.no/' },
    { c: 'FI', n: 'Finland', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'VR', app: 'VR Mobile', url: 'https://www.vr.fi/' }], wx: [{ n: 'FMI', url: 'https://en.ilmatieteenlaitos.fi/' }] },
    { c: 'IS', n: 'Iceland', cur: 'ISK', sos: '112', rescue: '112 (register at safetravel.is)',
      rail: [{ n: 'Strætó (bus)', app: 'Klappið', url: 'https://www.straeto.is/' }], wx: [{ n: 'Veðurstofa Íslands', url: 'https://en.vedur.is/' }, { n: 'SafeTravel', url: 'https://safetravel.is/' }] },
    { c: 'PL', n: 'Poland', cur: 'PLN', sos: '112', rescue: '985 / 601 100 300 (GOPR/TOPR)',
      rail: [{ n: 'PKP Intercity', app: 'PKP Intercity', url: 'https://www.intercity.pl/' }, { n: 'Koleo', app: 'Koleo', url: 'https://koleo.pl/' }], wx: [{ n: 'IMGW', url: 'https://meteo.imgw.pl/' }] },
    { c: 'CZ', n: 'Czechia', cur: 'CZK', sos: '112', rescue: '1210 (mountain service)',
      rail: [{ n: 'IDOS', app: 'IDOS', url: 'https://idos.cz/vlakyautobusymhdvse/spojeni/?f={from}&t={to}&date={dmy}&time={time}' }, { n: 'České dráhy', app: 'Můj vlak', url: 'https://www.cd.cz/' }], wx: [{ n: 'ČHMÚ', url: 'https://www.chmi.cz/' }] },
    { c: 'SK', n: 'Slovakia', cur: 'EUR', sos: '112', rescue: '18 300 (mountain rescue)',
      rail: [{ n: 'ZSSK', app: 'ZSSK', url: 'https://www.zssk.sk/' }], wx: [{ n: 'SHMÚ', url: 'https://www.shmu.sk/' }] },
    { c: 'HU', n: 'Hungary', cur: 'HUF', sos: '112', rescue: '112',
      rail: [{ n: 'MÁV', app: 'MÁV', url: 'https://www.mavcsoport.hu/' }], wx: [{ n: 'HungaroMet', url: 'https://www.met.hu/' }] },
    { c: 'SI', n: 'Slovenia', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'Slovenske železnice', app: 'SŽ', url: 'https://potniski.sz.si/' }], wx: [{ n: 'ARSO', url: 'https://meteo.arso.gov.si/' }] },
    { c: 'HR', n: 'Croatia', cur: 'EUR', sos: '112', rescue: '112 (HGSS)',
      rail: [{ n: 'HŽPP', app: 'HŽPP', url: 'https://www.hzpp.hr/' }], wx: [{ n: 'DHMZ', url: 'https://meteo.hr/' }] },
    { c: 'GR', n: 'Greece', cur: 'EUR', sos: '112', rescue: '112',
      rail: [{ n: 'Hellenic Train', app: 'Hellenic Train', url: 'https://www.hellenictrain.gr/' }], wx: [{ n: 'meteo.gr', url: 'https://www.meteo.gr/' }] },
    { c: 'US', n: 'United States', cur: 'USD', sos: '911', rescue: '911',
      rail: [{ n: 'Amtrak', app: 'Amtrak', url: 'https://www.amtrak.com/' }], wx: [{ n: 'National Weather Service', url: 'https://www.weather.gov/' }], aval: 'https://avalanche.org/' },
    { c: 'CA', n: 'Canada', cur: 'CAD', sos: '911', rescue: '911',
      rail: [{ n: 'VIA Rail', app: 'VIA Rail', url: 'https://www.viarail.ca/' }], wx: [{ n: 'Environment Canada', url: 'https://weather.gc.ca/' }], aval: 'https://avalanche.ca/' },
    { c: 'JP', n: 'Japan', cur: 'JPY', sos: '110 police / 119 fire & ambulance', rescue: '110',
      rail: [{ n: 'Jorudan', app: 'Norikae Annai', url: 'https://world.jorudan.co.jp/mln/en/' }, { n: 'NAVITIME', app: 'NAVITIME Transit', url: 'https://www.navitime.co.jp/' }], wx: [{ n: 'Japan Meteorological Agency', url: 'https://www.jma.go.jp/' }] },
    { c: 'AU', n: 'Australia', cur: 'AUD', sos: '000 (112 from mobiles)', rescue: '000',
      rail: [{ n: 'Transport info (state)', app: 'TripView / state app', url: 'https://www.australia.gov.au/public-transport' }], wx: [{ n: 'Bureau of Meteorology', url: 'http://www.bom.gov.au/' }] },
    { c: 'NZ', n: 'New Zealand', cur: 'NZD', sos: '111', rescue: '111',
      rail: [{ n: 'Great Journeys NZ', app: 'Great Journeys NZ', url: 'https://www.greatjourneysofnz.co.nz/' }], wx: [{ n: 'MetService (mountain)', url: 'https://www.metservice.com/mountains-and-parks' }], aval: 'https://avalanche.net.nz/' },
    { c: 'XX', n: 'Other country', cur: 'EUR', sos: '112', rescue: '112', rail: [], wx: [] }
  ],

  // Default links. Every one can be hidden, edited or replaced in Settings → Links.
  links: [
    { g: 'trails', n: 'Google Maps – hiking trails here', url: 'https://www.google.com/maps/search/hiking+trails/@{lat},{lon},{zoom}z' },
    { g: 'trails', n: 'Google Maps – this place', url: 'https://www.google.com/maps/search/?api=1&query={lat},{lon}' },
    { g: 'trails', n: 'Google Maps – terrain', url: 'https://www.google.com/maps/@?api=1&map_action=map&center={lat},{lon}&zoom={zoom}&basemap=terrain' },
    { g: 'trails', n: 'Waymarked Trails (open)', url: 'https://hiking.waymarkedtrails.org/#?map={zoom}.0/{lat}/{lon}' },
    { g: 'trails', n: 'OpenStreetMap (open)', url: 'https://www.openstreetmap.org/#map={zoom}/{lat}/{lon}' },
    { g: 'trails', n: 'OpenTopoMap (open)', url: 'https://opentopomap.org/#map={zoom}/{lat}/{lon}' },
    { g: 'trails', n: 'BRouter web planner (open)', url: 'https://brouter.de/brouter-web/#map={zoom}/{lat}/{lon}/standard&profile=hiking-mountain' },
    { g: 'trails', n: 'Komoot', url: 'https://www.komoot.com/plan/@{lat},{lon},{zoom}z' },
    { g: 'trails', n: 'AllTrails', url: 'https://www.alltrails.com/explore?b_tl_lat={n}&b_tl_lng={w}&b_br_lat={s}&b_br_lng={e}' },
    { g: 'trails', n: 'Outdooractive', url: 'https://www.outdooractive.com/en/map/#bm=OSM&center={lat},{lon}&zc={zoom}' },
    { g: 'trails', n: 'Mapy.com', url: 'https://mapy.com/en/turisticka?x={lon}&y={lat}&z={zoom}' },
    { g: 'trails', n: 'Wikiloc', url: 'https://www.wikiloc.com/wikiloc/map.do?lt={lat}&ln={lon}&z={zoom}&act=1' },
    { g: 'trails', n: 'Peakvisor / summits', url: 'https://peakvisor.com/panorama.html?lat={lat}&lng={lon}' },
    { g: 'weather', n: 'Windy', url: 'https://www.windy.com/{lat}/{lon}?{lat},{lon},{zoom}' },
    { g: 'weather', n: 'meteoblue', url: 'https://www.meteoblue.com/en/weather/week/{lat}N{lon}E' },
    { g: 'weather', n: 'Yr', url: 'https://www.yr.no/en/forecast/daily-table/{lat},{lon}' },
    { g: 'weather', n: 'Rain radar (RainViewer)', url: 'https://www.rainviewer.com/map.html?loc={lat},{lon},{zoom}' },
    { g: 'weather', n: 'Avalanche bulletins (EAWS)', url: 'https://www.avalanches.org/' },
    { g: 'travel', n: 'Google Maps – public transport', url: 'https://www.google.com/maps/dir/?api=1&origin={from}&destination={tlat},{tlon}&travelmode=transit' },
    { g: 'travel', n: 'Google Maps – driving', url: 'https://www.google.com/maps/dir/?api=1&origin={from}&destination={tlat},{tlon}&travelmode=driving' },
    { g: 'travel', n: 'OpenStreetMap directions (car, open)', url: 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route={flat},{flon};{tlat},{tlon}' },
    { g: 'travel', n: 'Deutsche Bahn (all of Europe)', url: 'https://www.bahn.de/buchung/fahrplan/suche#sts=true&so={from}&zo={to}&hd={date}T{time}:00' },
    { g: 'travel', n: 'Transitous (open source)', url: 'https://transitous.org/' },
    { g: 'travel', n: 'FlixBus', url: 'https://global.flixbus.com/' },
    { g: 'travel', n: 'BlaBlaCar', url: 'https://www.blablacar.com/' }
  ],

  // OpenStreetMap things you can show on the map (Overpass queries)
  poiKinds: [
    { k: 'water', n: 'Drinking water', icon: '💧', q: 'nwr["amenity"="drinking_water"];nwr["natural"="spring"]["drinking_water"!="no"];' },
    { k: 'camp', n: 'Campsites', icon: '⛺', q: 'nwr["tourism"="camp_site"];' },
    { k: 'hut', n: 'Huts & shelters', icon: '🛖', q: 'nwr["tourism"~"alpine_hut|wilderness_hut"];nwr["amenity"="shelter"];' },
    { k: 'station', n: 'Train & bus stops', icon: '🚉', q: 'nwr["railway"~"station|halt"];node["highway"="bus_stop"];' },
    { k: 'parking', n: 'Parking', icon: '🅿️', q: 'nwr["amenity"="parking"];' },
    { k: 'peak', n: 'Peaks', icon: '⛰️', q: 'node["natural"="peak"]["name"];' },
    { k: 'view', n: 'Viewpoints', icon: '👀', q: 'nwr["tourism"="viewpoint"];' },
    { k: 'food', n: 'Shops & restaurants', icon: '🛒', q: 'nwr["shop"~"supermarket|convenience"];nwr["amenity"~"restaurant|cafe"];' },
    { k: 'toilet', n: 'Toilets', icon: '🚻', q: 'nwr["amenity"="toilets"];' }
  ],

  placeKinds: [
    { k: 'pin', n: 'Place', icon: '📍' }, { k: 'camp', n: 'Camp / tent spot', icon: '⛺' }, { k: 'hut', n: 'Hut / hotel', icon: '🛖' },
    { k: 'water', n: 'Water', icon: '💧' }, { k: 'parking', n: 'Parking', icon: '🅿️' }, { k: 'station', n: 'Station / stop', icon: '🚉' },
    { k: 'view', n: 'Viewpoint', icon: '👀' }, { k: 'peak', n: 'Summit', icon: '⛰️' }, { k: 'food', n: 'Food', icon: '🍽️' }, { k: 'warn', n: 'Caution', icon: '⚠️' }
  ],

  tripTypes: [
    { k: 'day', n: 'Day hike' }, { k: 'hut', n: 'Hut-to-hut' }, { k: 'camp', n: 'Camping trip' },
    { k: 'thru', n: 'Long-distance / thru-hike' }, { k: 'winter', n: 'Winter / snowshoe' }, { k: 'other', n: 'Other' }
  ],

  // Packing templates: [category, item, grams, consumable?]
  packTemplates: {
    'Day hike': [
      ['Clothing', 'Hiking boots / trail shoes', 0], ['Clothing', 'Rain jacket', 300], ['Clothing', 'Warm layer (fleece)', 350], ['Clothing', 'Hat & sunglasses', 120],
      ['Gear', 'Daypack', 900], ['Gear', 'Map / phone with offline map', 200], ['Gear', 'Power bank + cable', 250], ['Gear', 'Headlamp', 80],
      ['Safety', 'First aid kit', 250], ['Safety', 'Sunscreen', 100], ['Safety', 'Whistle', 10], ['Safety', 'ID, cash & cards', 50],
      ['Food & water', 'Water (1.5 l)', 1500, 1], ['Food & water', 'Lunch & snacks', 500, 1]
    ],
    'Hut-to-hut': [
      ['Clothing', 'Spare shirt & socks', 300], ['Clothing', 'Base layer for the hut', 250], ['Clothing', 'Gloves & beanie', 120], ['Clothing', 'Rain trousers', 250],
      ['Sleep', 'Sleeping bag liner (hut sleeping bag)', 250], ['Sleep', 'Earplugs', 5], ['Gear', 'Backpack 30–40 l', 1300], ['Gear', 'Trekking poles', 450],
      ['Hygiene', 'Toothbrush & small towel', 150], ['Admin', 'Hut reservations & Alpine club card', 20], ['Food & water', 'Water (1.5 l)', 1500, 1], ['Food & water', 'Snacks for each day', 600, 1]
    ],
    'Camping': [
      ['Shelter', 'Tent (incl. pegs)', 1800], ['Sleep', 'Sleeping bag', 1100], ['Sleep', 'Sleeping pad', 500], ['Sleep', 'Pillow', 80],
      ['Kitchen', 'Stove', 100], ['Kitchen', 'Gas canister', 360, 1], ['Kitchen', 'Pot & spork', 200], ['Kitchen', 'Lighter', 20], ['Kitchen', 'Water filter', 90],
      ['Gear', 'Backpack 50–65 l', 1600], ['Gear', 'Trash bag', 20], ['Hygiene', 'Trowel & toilet paper', 100], ['Hygiene', 'Biodegradable soap', 50],
      ['Food & water', 'Breakfasts', 300, 1], ['Food & water', 'Dinners (dehydrated)', 400, 1]
    ],
    'Winter': [
      ['Clothing', 'Insulated jacket', 450], ['Clothing', 'Warm gloves + spare', 200], ['Clothing', 'Gaiters', 250], ['Gear', 'Snowshoes or microspikes', 1500],
      ['Safety', 'Avalanche transceiver', 220], ['Safety', 'Probe', 280], ['Safety', 'Shovel', 600], ['Safety', 'Emergency bivy', 120], ['Food & water', 'Thermos with hot drink', 900, 1]
    ]
  },

  emergencyGeneral: 'Europe-wide: 112. Tell them where you are (coordinates), what happened, how many people, injuries, weather at your spot.'
};

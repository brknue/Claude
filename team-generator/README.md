# Random Team Generator

Paste a list of names, set your rules and shuffle them into random teams. Save the result as a PDF to share.

**Live:** https://brknue.github.io/Claude/team-generator/

## Features

- Split by number of teams or by people per team
- Leftovers: spread across teams, own team, or bench
- Custom team names and colours (rename by tapping a team name)
- Rules: spread people out (e.g. captains), keep pairs apart, keep groups together
- Remove duplicates, sort A–Z, numbered lists
- Shuffle again / previous draw / copy as text
- PDF export (A4, coloured team boxes, date)
- Settings remembered in the browser (`localStorage` key `rtg`)

## Files

- `index.html` — the whole app
- `jspdf.umd.min.js` — [jsPDF](https://github.com/parallax/jsPDF) 2.5.1 (MIT), bundled so no external CDN is loaded

Works offline once loaded. No tracking, no external fonts.

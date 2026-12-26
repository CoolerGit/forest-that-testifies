# Case for the Canopy

A browser game set in Shah Alam Community Forest, a real forest in Selangor with a real road being built through it. You walk the forest collecting real plant records as evidence, then defend them at a hearing against a developer who goes after your weakest card first.

![The hearing: the developer has revealed the grades, and the yellow creeper was a trap](docs/hearing.jpg)

**Play it:** https://case-for-the-canopy.vercel.app
**Demo video:** _link added on submission_

Built solo for [CrackleHacks 2026](https://cracklehacks.devpost.com/) (theme: Plants), 25 to 31 December 2026.

## How it plays

The forest map is drawn from OpenStreetMap: the trails, the streams, the forest boundary and the road itself, which is [way 1352630127](https://www.openstreetmap.org/way/1352630127), tagged `highway=construction`. Every marker in the forest is a real GBIF plant record placed where someone recorded it; there are 65 of them across 39 species, all within a kilometre of the road. Walk up to one and its evidence card opens, with photos, a range map of Peninsular Malaysia, its native status from Kew's World Checklist of Vascular Plants and a published source for what it does in the forest.

![Walking the forest, with the road under construction cutting through it](docs/walk.jpg)

The card never shows its grade. You keep up to six cards, judging from the clues (how accurate the location is, how far it sits from the road, whether it's native and whether anyone has published its role), and take them to the hearing. The developer makes three claims, and each one needs specific proof: a canopy and an understory to show it isn't scrub, a rare plant to show it's worth stopping a road for, and plants that hold the soil and grow in wet ground to show the damage won't stay inside the forest. When you present, the grades are revealed and the developer attacks your weakest card, then the next weakest, until one holds. Traps and inferred cards break, cost you credibility and leave your case file for good; if credibility hits zero, the panel stops listening.

Win all three hearings and the panel sides with the forest. You can then print an A4 brief that cites every plant back to its GBIF record and published source.

The developer, the hearing and the claims are fictional. They don't quote or represent any real person, company or government body. The forest, the road and every plant record are real.

## How a card gets its grade

No grade is decided by AI. `src/rules.js` sets them with fixed rules, and `npm test` checks them:

| Grade | Rule |
|---|---|
| Observed | A native plant with a published role, an openly licensed photo and a location accurate to 100 m or better, within 250 m of the road |
| Cited | The same, but more than 250 m from the road or without a usable photo |
| Inferred | No published role, or a location only good to more than 100 m |
| Trap | Invasive, introduced or cultivated, so it says nothing about the native forest |

The current snapshot holds 5 observed, 12 cited, 31 inferred and 17 trap records. Native status comes from Kew's distribution data for Malaya (TDWG code MLY), read through the GBIF API. Roles come from Malaysian sources first (MyBIS, FRIM, the Sarawak Forest Department and Malaysian university journals), then regional Malesian ones; a plant only counts as rare if a Malaysian source says it's threatened or endemic and uncommon.

## How Graphify is used

I used [Graphify](https://graphify.com/) in two places, and the game would lose two features without it.

1. **The case graph.** `scripts/build-casefile.mjs` writes 57 Markdown notes into `casefile/`: one per species, one per kind of evidence and one per claim, linked to each other with relative links. `graphify extract` turns them into a knowledge graph of 57 nodes and 60 edges, which `scripts/export-graph.mjs` exports to `data/graph.json`. In the game, that graph powers the case board (each claim, the proof it needs and the cards that give it, plus a button that marks the plants in the forest that could fill a gap), the "Connected evidence" section on every card and the field notes at each hearing. You can explore the graph itself at [/case-graph.html](https://case-for-the-canopy.vercel.app/case-graph.html). Grades are left out of the notes on purpose, so the graph can give hints without giving away a hidden grade.
2. **The code graph.** I ran Graphify over the game's own source; it found 146 nodes and 337 edges, all committed in [`docs/graphify-out/`](docs/graphify-out/) with its report and an interactive `graph.html`, so anyone can see how the modules fit together before reading them.

Relative links mattered more than I expected: my first version used Obsidian-style `[[wikilinks]]`, and Graphify recovered 26 of 50 links. Switching to relative Markdown links got all 52.

Graphify uses Gemini as its extraction backend, and that is the only place Gemini appears. It runs once at build time; nothing in the game calls an AI model while you play.

## Run it locally

```bash
git clone https://github.com/CoolerGit/forest-that-testifies.git
cd forest-that-testifies
npm install
npm run dev      # http://localhost:5173
npm test         # grading and hearing rules
npm run build    # static site in dist/
```

The game itself needs no keys. Only rebuilding the case graph does:

```bash
uv tool install "graphifyy[gemini]"
cp .env.example .env    # add GEMINI_API_KEY from https://aistudio.google.com/apikey
npm run build:graph
```

`npm run build:data` rebuilds `data/evidence.json` from GBIF, Kew and the role sources.

## What's live and what's saved

The plant records are a saved GBIF snapshot from 25 December 2026, and the game labels it on screen ("Saved GBIF snapshot, 25 Dec 2026"). I saved them rather than fetching live because each record needs its native status, role source and grade worked out before it can be played, and a record that changes mid-game would change its grade. The main photo for each record is copied into `public/photos`, and the extra gallery photos load from GBIF; every photo shows its CC licence and photographer on the card.

## Credits

Plant records from [GBIF](https://www.gbif.org/) contributors, mostly iNaturalist observers, each credited on its card. Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Native status from the [World Checklist of Vascular Plants](https://powo.science.kew.org/) (Royal Botanic Gardens, Kew). Fonts are Chillax and Gambetta from [Fontshare](https://www.fontshare.com/).

Made by [CoolerDude](https://github.com/CoolerGit).

# Graph Report - casefile  (2026-12-25)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 57 nodes · 60 edges · 12 communities (7 shown, 5 thin omitted)
- Extraction: 0% EXTRACTED · 100% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 1.0)
- Token cost: 675 input · 49 output

## Graph Freshness
- Built from commit: `88cb0659`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- understory
- wetland
- planted
- food-for-wildlife
- canopy
- climber
- invasive
- indicator
- Burmannia coelestis
- Dracaena maingayi
- Ipomoea cairica
- Murraya paniculata

## God Nodes (most connected - your core abstractions)
1. `Dillenia suffruticosa` - 3 edges
2. `Macaranga gigantea` - 3 edges
3. `Acacia auriculiformis` - 3 edges
4. `Pometia pinnata` - 3 edges
5. `Codonoboea quinquevulnera` - 2 edges
6. `Magnolia villosa` - 2 edges
7. `Nepenthes gracilis` - 2 edges
8. `Urena lobata` - 2 edges
9. `Bidens alba` - 2 edges
10. `Dicranopteris linearis` - 2 edges

## Surprising Connections (you probably didn't know these)
- `Magnolia villosa` --implements--> `canopy`  [INFERRED]
  species/magnolia-villosa.md → evidence/canopy.md
- `Globba pendula` --implements--> `understory`  [INFERRED]
  species/globba-pendula.md → evidence/understory.md
- `Phanera semibifida` --implements--> `edge`  [INFERRED]
  species/phanera-semibifida.md → evidence/edge.md
- `Dicranopteris linearis` --implements--> `pioneer`  [INFERRED]
  species/dicranopteris-linearis.md → evidence/pioneer.md
- `Codonoboea quinquevulnera` --implements--> `understory`  [INFERRED]
  species/codonoboea-quinquevulnera.md → evidence/understory.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Developer Claims against SACF** — claims_no_one_outside, claims_nothing_rare, claims_scrub [INFERRED 1.00]

## Communities (12 total, 5 thin omitted)

### Community 0 - "understory"
Cohesion: 0.22
Nodes (10): Claim: nothing-rare, Claim: scrub, rare, understory, Shah Alam Community Forest, Codonoboea quinquevulnera, Magnolia villosa, Melastoma malabathricum (+2 more)

### Community 1 - "wetland"
Cohesion: 0.27
Nodes (10): edge, pioneer, wetland, Ardisia elliptica, Blechnopsis orientalis, Dillenia suffruticosa, Macaranga gigantea, Nepenthes gracilis (+2 more)

### Community 2 - "planted"
Cohesion: 0.22
Nodes (9): Claim: no-one-outside, planted, pollinators, soil, Acacia auriculiformis, Bidens alba, Cocos nucifera, Dicranopteris linearis (+1 more)

### Community 3 - "food-for-wildlife"
Cohesion: 0.29
Nodes (7): food-for-wildlife, Asystasia gangetica, Baccaurea parviflora, Eugeissona tristis, Ficus grossularioides, Ficus kerkhovenii, Muntingia calabura

### Community 4 - "canopy"
Cohesion: 0.40
Nodes (6): canopy, water, Calophyllum pulcherrimum, Globba pendula, Pometia pinnata, Vitex pinnata

### Community 5 - "climber"
Cohesion: 0.33
Nodes (6): climber, Amydrium medium, Cassytha filiformis, Epipremnum giganteum, Phanera semibifida, Trichosanthes scabra

### Community 6 - "invasive"
Cohesion: 0.50
Nodes (4): invasive, Acacia mangium, Miconia crenata, Sphagneticola trilobata

## Knowledge Gaps
- **28 isolated node(s):** `Melastoma malabathricum`, `Nephrolepis biserrata`, `Strobilanthes reptans`, `Ardisia elliptica`, `Blechnopsis orientalis` (+23 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 28 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `canopy` connect `canopy` to `understory`, `wetland`?**
  _High betweenness centrality (0.345) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `food-for-wildlife` (e.g. with `Asystasia gangetica` and `Baccaurea parviflora`) actually correct?**
  _`food-for-wildlife` has 7 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Melastoma malabathricum`, `Nephrolepis biserrata`, `Strobilanthes reptans` to the rest of the system?**
  _28 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Why does `Macaranga gigantea` connect `wetland` to `canopy`?**
  _High betweenness centrality (0.290) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `understory` (e.g. with `Claim: scrub` and `Codonoboea quinquevulnera`) actually correct?**
  _`understory` has 6 INFERRED edges - model-reasoned connections that need verification._
- **Why does `edge` connect `wetland` to `climber`?**
  _High betweenness centrality (0.214) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `wetland` (e.g. with `Claim: no-one-outside` and `Ardisia elliptica`) actually correct?**
  _`wetland` has 6 INFERRED edges - model-reasoned connections that need verification._
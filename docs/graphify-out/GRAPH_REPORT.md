# Graph Report - docs  (2026-12-26)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 146 nodes · 337 edges · 9 communities
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 10 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `105f3a71`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8

## God Nodes (most connected - your core abstractions)
1. `startWalk()` - 19 edges
2. `openCard()` - 18 edges
3. `createHearing()` - 16 edges
4. `present()` - 13 edges
5. `coach()` - 10 edges
6. `buildWorld()` - 9 edges
7. `cardEl()` - 9 edges
8. `mainPhoto()` - 9 edges
9. `fieldNotes()` - 9 edges
10. `mountStage()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `startWalk()` --calls--> `buildWorld()`  [EXTRACTED]
  walk.js → world.js
- `startWalk()` --calls--> `minimapBase()`  [EXTRACTED]
  walk.js → world.js
- `cardEl()` --calls--> `mainPhoto()`  [EXTRACTED]
  hearing.js → card.js
- `createHearing()` --calls--> `coach()`  [EXTRACTED]
  hearing.js → coach.js
- `createHearing()` --calls--> `fieldNotes()`  [EXTRACTED]
  hearing.js → graph.js

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.16
Nodes (16): insideEdges(), resize(), bboxOf(), blob(), buildWorld(), hits(), lineDist(), minimapBase() (+8 more)

### Community 1 - "Community 1"
Cohesion: 0.29
Nodes (18): icon(), setRibbon(), shownGrade(), attackLine(), cardEl(), chip(), createHearing(), burst() (+10 more)

### Community 2 - "Community 2"
Cohesion: 0.21
Nodes (18): renderCaseFile(), coach(), coached(), reduced(), seen, KEYS, reduced(), startWalk() (+10 more)

### Community 3 - "Community 3"
Cohesion: 0.12
Nodes (13): board, guide, paintSound(), pause, restart, soundBtns, title, walk (+5 more)

### Community 4 - "Community 4"
Cohesion: 0.26
Nodes (16): date(), dialog, enlarge(), fly(), ICONS, licenceName(), lightbox, link() (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.22
Nodes (13): createBoard(), render(), el(), words(), mainPhoto(), adj, byKey, connected() (+5 more)

### Community 6 - "Community 6"
Cohesion: 0.21
Nodes (11): distToLine(), distToSegment(), toMetres(), breaks(), gradeRecord(), GRADES, NEAR_M, NON_NATIVE (+3 more)

### Community 7 - "Community 7"
Cohesion: 0.50
Nodes (8): cardLine(), date(), el(), GRADE, link(), showBrief(), STATUS, words()

### Community 8 - "Community 8"
Cohesion: 0.46
Nodes (7): mountStage(), bench(), developer(), outline(), render(), room(), palette()

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `startWalk()` connect `Community 2` to `Community 0`, `Community 3`, `Community 4`, `Community 8`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `startWalk()` (e.g. with `frame()` and `resize()`) actually correct?**
  _`startWalk()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.12105263157894737 - nodes in this community are weakly interconnected._
- **Why does `createHearing()` connect `Community 1` to `Community 2`, `Community 3`, `Community 5`, `Community 6`, `Community 8`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **Why does `mountStage()` connect `Community 8` to `Community 1`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
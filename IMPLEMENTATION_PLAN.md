# RimWorld-Like Browser Game - Implementation Plan

## Table of Contents
1. [RimWorld Deep Research Summary](#1-rimworld-deep-research-summary)
2. [Technology Stack Analysis](#2-technology-stack-analysis)
3. [Architecture Design](#3-architecture-design)
4. [MVP Feature Scope](#4-mvp-feature-scope)
5. [Implementation Phases](#5-implementation-phases)
6. [File Structure](#6-file-structure)
7. [Estimated Timeline](#7-estimated-timeline)

---

## 1. RimWorld Deep Research Summary

### What IS RimWorld?
RimWorld is a **colony management story generator** where 3+ crash-landed colonists survive on an alien planet. The player uses **indirect control** (setting priorities, not giving direct orders) while an AI Storyteller curates events to create emergent narratives.

### Core Systems That Make It Work

| System | Purpose | Why It Matters |
|--------|---------|----------------|
| **Pawn System** | Each colonist has traits, skills, backstories, passions | Creates unique characters you care about |
| **Needs System** | Hunger, rest, recreation, mood bars drain over time | Creates urgency and scheduling pressure |
| **Work Priorities** | 1-4 priority levels across 18+ work types | Indirect control = the core loop |
| **Mood/Mental Breaks** | Thoughts sum to mood %; below thresholds = breaks | Creates cascading crises (the drama engine) |
| **AI Storyteller** | Dispatches events based on colony wealth & time | Curated difficulty curve & pacing |
| **Building/Rooms** | Enclosed spaces get stats (beauty, cleanliness, etc.) | Base design = creative expression |
| **Combat** | Cover-based, real-time with pause, body part damage | Existential threat & tactical decisions |
| **Research Tree** | Directed graph of tech unlocks | Progression & long-term goals |
| **Resources/Crafting** | Mining, farming, hunting → crafting with quality tiers | Economic engine & survival loop |
| **Temperature/Seasons** | Growing seasons, heating/cooling, food spoilage | Environmental pressure |

### The Secret Sauce: Cascading Systems
The magic of RimWorld is that **every system connects to every other system**:
- Colonist injured → can't work → colony understaffed → rooms get dirty → mood drops → mental break → destroys food → starvation → more breaks → colony death spiral

This interconnection is what generates stories. An MVP MUST preserve this cascade effect.

### Key Design Rules
1. **Indirect control**: Players set priorities, pawns decide actions autonomously
2. **Wealth = Difficulty**: More stuff you have → harder raids become
3. **Failure is fun**: Colony disasters should be entertaining to watch
4. **Characters feel unique**: Even 3 pawns should feel distinct through traits/skills
5. **Time pressure**: Multiple urgent needs competing for limited pawn-hours

---

## 2. Technology Stack Analysis

### Engine Selection: **Phaser 3** (Recommended)

| Option | Pros | Cons | Verdict |
|--------|------|------|---------|
| **Phaser 3** | Full game framework, built-in tilemap support, scene management, input handling, physics, camera, audio, massive community, 2000+ examples | ~1.2MB bundle, opinionated structure | **Best fit** - provides everything needed out of the box |
| **PixiJS** | Faster raw rendering (2x), smaller bundle (450KB), more flexible | No game systems (no physics, no tilemaps, no scenes, no audio) - must build everything | Too low-level for this scope |
| **Excalibur.js** | TypeScript-native, built-in ECS, pathfinding support | Smaller community, fewer examples | Good alternative but less mature ecosystem |
| **Raw Canvas/WebGL** | Maximum control, smallest bundle | Must build EVERYTHING from scratch | Far too much work |

**Why Phaser 3 wins:**
- Native tilemap support (critical for a grid-based colony sim)
- Scene manager for game states (menu, gameplay, pause, events)
- Built-in camera system (zoom, pan, follow)
- Input handling (keyboard, mouse, touch)
- Excellent documentation and 2000+ code examples
- Compatible with Tiled map editor for tilemap design
- WebGL with Canvas fallback

Sources: [generalistprogrammer.com](https://generalistprogrammer.com/tutorials/best-html5-game-frameworks-2025), [thelinuxcode.com](https://thelinuxcode.com/8-best-javascript-game-engines-2026-a-practical-field-tested-guide/)

### Full Technology Stack

```
┌─────────────────────────────────────────────┐
│              PRESENTATION LAYER              │
├─────────────────────────────────────────────┤
│  Phaser 3         - Game rendering engine    │
│  HTML/CSS         - UI overlays (menus, HUD) │
│  Tiled            - Map editor (dev tool)    │
├─────────────────────────────────────────────┤
│              APPLICATION LAYER               │
├─────────────────────────────────────────────┤
│  TypeScript       - Primary language         │
│  ECS Pattern      - Game architecture        │
│  A* Pathfinding   - Pawn navigation          │
│  State Machine    - Pawn AI / behavior       │
│  Event Bus        - System communication     │
├─────────────────────────────────────────────┤
│              DATA/PERSISTENCE LAYER          │
├─────────────────────────────────────────────┤
│  localStorage     - Save/Load game state     │
│  JSON             - Data definitions         │
│  IndexedDB        - Large save files (opt.)  │
├─────────────────────────────────────────────┤
│              BUILD/DEV TOOLS                 │
├─────────────────────────────────────────────┤
│  Vite             - Build tool & dev server  │
│  TypeScript       - Type safety              │
│  ESLint/Prettier  - Code quality             │
└─────────────────────────────────────────────┘
```

### Key Libraries & Tools

| Library | Purpose | Why |
|---------|---------|-----|
| **Phaser 3** | Game engine | Tilemap, rendering, camera, input, audio |
| **TypeScript** | Language | Type safety critical for complex game systems |
| **Vite** | Build tool | Fast HMR, ES module support, tree-shaking |
| **easystar.js** | Pathfinding | Lightweight A* for tilemaps, async-friendly |
| **Tiled** | Map editor | Visual tilemap creation, exports JSON for Phaser |
| **dat.GUI / lil-gui** | Debug panel | Tweak game values in real-time during dev |
| **Howler.js** | Audio (optional) | Better audio than Phaser's built-in for ambient |

### Why NOT a Traditional ECS Library?

For an MVP colony sim, a **lightweight custom ECS-inspired architecture** is better than a heavy ECS library (like bitecs/ecsy) because:
- Colony sims have <100 entities (not millions like particle sims)
- Readability matters more than cache performance at this scale
- We need rich entity behaviors (state machines), not just data processing
- Easier to debug and iterate on

We'll use ECS **concepts** (composition over inheritance, data-driven entities, systems processing entities) without a formal ECS framework.

---

## 3. Architecture Design

### High-Level Architecture

```
Game Loop (Phaser Scene)
    │
    ├── World Manager
    │   ├── TileMap (terrain, buildings, zones)
    │   ├── Weather/Season System
    │   └── Resource Map (ore, trees, etc.)
    │
    ├── Entity Manager
    │   ├── Pawns (colonists)
    │   ├── Items (resources, equipment)
    │   └── Wildlife (animals)
    │
    ├── System Manager (runs each tick)
    │   ├── NeedsSystem (drain hunger/rest/rec)
    │   ├── WorkSystem (assign tasks from priorities)
    │   ├── MovementSystem (pathfinding + movement)
    │   ├── MoodSystem (calculate thoughts → mood)
    │   ├── CombatSystem (handle fights)
    │   ├── BuildingSystem (construction progress)
    │   ├── GrowthSystem (crops, seasons)
    │   ├── TemperatureSystem (room temps)
    │   └── StorytellerSystem (event scheduling)
    │
    ├── AI Director (Storyteller)
    │   ├── Wealth Calculator
    │   ├── Event Pool
    │   ├── Cooldown Manager
    │   └── Difficulty Scaler
    │
    ├── UI Manager
    │   ├── HUD (resource bar, time controls)
    │   ├── Pawn Info Panel
    │   ├── Work Priority Tab
    │   ├── Build Menu
    │   └── Event Notifications
    │
    └── Save/Load Manager
        ├── Serialization
        └── localStorage / IndexedDB
```

### Pawn AI Architecture (Behavior Tree / Utility AI Hybrid)

```
Pawn Decision Loop (every N ticks):
    1. Check for emergencies (fire, mental break, fleeing)
    2. Check current need thresholds:
       - Hunger critical? → Find food
       - Rest critical? → Find bed
       - Recreation low? → Find joy source
    3. If needs OK → Check work priorities (left to right, top to bottom)
       - Find highest priority available task
       - Path to task location
       - Execute task (with skill-based speed)
    4. If no work → Wander / socialize
```

### Game Loop Timing

```
Real Time → Game Time (adjustable speed):
  1x  = 1 real second  = ~2 game minutes
  2x  = 1 real second  = ~4 game minutes  
  3x  = 1 real second  = ~8 game minutes
  
One game day = ~12 minutes at 1x speed
One season (15 days) = ~3 hours at 1x speed

Tick rate: 60 ticks/second (matching Phaser's default)
Game systems update every: 10-60 ticks (depending on system)
  - Movement: every tick
  - Needs drain: every 60 ticks (1 second)
  - Mood recalc: every 120 ticks (2 seconds)  
  - Storyteller: every 600 ticks (10 seconds)
```

---

## 4. MVP Feature Scope

### Phase 1: Core MVP (Playable Prototype)

#### 4.1 Map & World
- [x] 64x64 tile grid (procedurally generated)
- [x] Terrain types: Grass, dirt, rock, water, fertile soil
- [x] Resources on map: Trees (wood), stone chunks, steel ore
- [x] Day/night cycle (visual + affects sleep)
- [x] Basic seasons (affects crop growth)

#### 4.2 Pawns (3 starting colonists)
- [x] 6 skills: Shooting, Melee, Construction, Cooking, Growing, Intellectual
- [x] 2-3 traits per pawn (from pool of ~15 traits)
- [x] Passions (no/minor/major) per skill
- [x] A* pathfinding on tilemap
- [x] Autonomous behavior based on priorities

#### 4.3 Needs System
- [x] Hunger (drain over time, eat meals/raw food)
- [x] Rest (drain over time, sleep in bed/ground)
- [x] Recreation (drain, satisfied by joy objects)
- [x] Mood (sum of active thoughts)

#### 4.4 Work System
- [x] Priority grid (4 levels) for work types
- [x] Work types: Haul, Cook, Construct, Grow, Mine, Hunt, Clean, Research
- [x] Task generation from designations and buildings
- [x] Skill-based work speed

#### 4.5 Mood & Mental Breaks
- [x] Thoughts system (+/- modifiers with duration)
- [x] Key thoughts: ate meal quality, slept quality, room beauty, pain, colonist death
- [x] Break thresholds: Minor (35%), Major (25%)
- [x] Break types: Wander sadly, Food binge, Tantrum

#### 4.6 Building
- [x] Wall, door, bed, table, chair, campfire, torch
- [x] Stove (cooking), research bench, growing zone
- [x] Room detection (enclosed space)
- [x] Room stats: Space, Beauty (simplified)
- [x] Construction requiring materials + builder time

#### 4.7 Resources & Crafting
- [x] Resources: Wood, Steel, Stone, Food (raw + meals)
- [x] Gathering: Chop trees, mine ore, harvest crops
- [x] Cooking: Raw food → Simple meal (stove required)
- [x] 3 crop types: Rice (fast), Corn (slow, efficient), Potatoes (any soil)

#### 4.8 Basic Combat
- [x] Draft mode (direct pawn control)
- [x] Ranged + melee weapons
- [x] Simple cover system (walls = good cover, nothing = exposed)
- [x] Health: HP per pawn, injuries reduce capacity
- [x] Down/death at 0 HP

#### 4.9 AI Storyteller (Simplified Cassandra)
- [x] Track colony wealth
- [x] Event cooldown timer
- [x] Escalating difficulty
- [x] Events: Raid (1-3 enemies), Wanderer joins, Resource drop, Cold snap
- [x] Raid strength scales with wealth

#### 4.10 UI
- [x] Resource bar (top)
- [x] Time controls (pause, 1x, 2x, 3x)
- [x] Pawn selection → Info panel (needs, skills, mood)
- [x] Build menu (bottom)
- [x] Work priority tab
- [x] Notifications for events
- [x] Camera: pan (WASD/drag) + zoom (scroll)

#### 4.11 Research (Simple)
- [x] 8-10 research projects in a linear tree
- [x] Unlocks: Better meals, electricity basics, gun turret, better beds, medicine

#### 4.12 Save/Load
- [x] Save full game state to localStorage
- [x] Load from saved state
- [x] Auto-save every 5 minutes

---

## 5. Implementation Phases

### Phase 1: Foundation (Week 1-2)
**Goal: Rendered tilemap with a moving pawn**

| Task | Details | Est. Hours |
|------|---------|-----------|
| Project setup | Vite + TypeScript + Phaser 3 boilerplate | 2h |
| Tilemap generation | Procedural 64x64 map with terrain types | 6h |
| Camera system | Pan (WASD/drag), zoom (scroll), bounds | 3h |
| Pawn entity | Sprite, position, basic data structure | 3h |
| Pathfinding | A* integration with tilemap walkability | 6h |
| Pawn movement | Click-to-move, smooth tile-to-tile animation | 4h |
| Basic UI shell | Resource bar, selection panel placeholder | 4h |
| Game clock | Day/night cycle, time speed controls, tick system | 4h |

**Deliverable:** Pawn walks around a procedural map, camera works, day/night cycles.

---

### Phase 2: Pawn Intelligence (Week 3-4)
**Goal: Pawns autonomously work, eat, and sleep**

| Task | Details | Est. Hours |
|------|---------|-----------|
| Pawn data model | Skills, traits, passions, backstory generation | 6h |
| Needs system | Hunger/Rest/Recreation bars draining over time | 6h |
| Work priority system | Priority grid UI + task assignment logic | 10h |
| Task system | Task queue, task types, task claiming by pawns | 8h |
| Basic jobs | Haul, Chop tree, Mine rock, Cook (without buildings) | 8h |
| Sleeping | Find bed (or ground), rest need recovery | 3h |
| Eating | Find food, consume, hunger recovery | 3h |
| Pawn info panel | UI showing skills, needs bars, current activity | 6h |

**Deliverable:** 3 pawns autonomously gather resources, eat, sleep, and work based on priorities.

---

### Phase 3: Building & Rooms (Week 5-6)
**Goal: Players can build a base, rooms affect mood**

| Task | Details | Est. Hours |
|------|---------|-----------|
| Build menu UI | Category tabs, ghost placement, material cost display | 8h |
| Construction system | Blueprint → Builder assigned → Progress → Complete | 8h |
| Buildings | Walls, doors, beds, table, chairs, stove, campfire | 8h |
| Room detection | Flood-fill enclosed space detection | 6h |
| Room stats | Calculate beauty, space, impressiveness | 4h |
| Zones | Growing zones, stockpile zones | 6h |
| Temperature (basic) | Outdoor temp by season, indoors = comfortable | 4h |
| Furniture effects | Bed quality → rest effectiveness, table → "ate at table" | 3h |

**Deliverable:** Players can build walls/rooms, furnish them, rooms affect pawn mood.

---

### Phase 4: Mood, Events & Combat (Week 7-8)
**Goal: Dramatic events happen, mood system creates crises**

| Task | Details | Est. Hours |
|------|---------|-----------|
| Thoughts system | Thought entries with mood value + duration + stacking | 6h |
| Mood calculation | Sum thoughts → mood bar, threshold detection | 4h |
| Mental breaks | Trigger at thresholds, break behavior AI | 6h |
| Storyteller AI | Wealth tracking, event scheduling, cooldowns | 10h |
| Event: Raid | Spawn hostile pawns, basic combat AI | 8h |
| Combat system | Draft mode, attack commands, damage, HP, cover bonus | 10h |
| Event: Wanderer | New colonist arrives with random stats | 3h |
| Event: Resource drop | Random resources fall on map | 2h |
| Notifications | Event popups, alerts, letter system | 4h |
| Death system | Pawn death, corpse, mood effects on survivors | 4h |

**Deliverable:** Game generates dramatic events, combat works, mood cascades create crises.

---

### Phase 5: Research, Polish & Save (Week 9-10)
**Goal: Complete game loop with progression and persistence**

| Task | Details | Est. Hours |
|------|---------|-----------|
| Research tree | 8-10 techs, research bench, unlock system | 8h |
| Crop growth | Planting → growth stages → harvest, seasons affect growth | 6h |
| Cooking/meals | Simple meals from raw food at stove | 4h |
| Save/Load system | Serialize full state → localStorage, load & reconstruct | 10h |
| Auto-save | Timer-based auto-save with notification | 2h |
| Game over | Colony wipe detection, restart option | 3h |
| Balance pass | Tune numbers: need drain rates, work speeds, raid scaling | 6h |
| Sound effects | Basic audio: ambient, building, combat, UI clicks | 4h |
| Tutorial hints | First-time player tooltips for key mechanics | 4h |
| Bug fixing | Testing & stabilization | 10h |

**Deliverable:** Complete playable MVP with save/load, research progression, and balanced gameplay.

---

## 6. File Structure

```
rimworld-browser/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── assets/
│       ├── sprites/
│       │   ├── pawns/           # Pawn sprites & animations
│       │   ├── buildings/       # Wall, door, furniture sprites
│       │   ├── terrain/         # Grass, dirt, rock, water tiles
│       │   ├── resources/       # Trees, ore, food items
│       │   ├── items/           # Weapons, tools
│       │   └── effects/         # Blood, fire, construction
│       ├── audio/
│       │   ├── ambient/         # Background music/sounds
│       │   ├── sfx/             # Sound effects
│       │   └── ui/              # Click sounds
│       └── ui/                  # UI icons, panels
├── src/
│   ├── main.ts                  # Entry point, Phaser config
│   ├── config/
│   │   ├── game.config.ts       # Game constants & settings
│   │   ├── traits.data.ts       # Trait definitions
│   │   ├── buildings.data.ts    # Building definitions
│   │   ├── research.data.ts     # Research tree data
│   │   └── events.data.ts       # Event definitions
│   ├── scenes/
│   │   ├── BootScene.ts         # Asset loading
│   │   ├── MainMenuScene.ts     # Title screen
│   │   ├── GameScene.ts         # Main gameplay scene
│   │   ├── UIScene.ts           # HUD overlay scene (runs parallel)
│   │   └── PauseScene.ts        # Pause menu
│   ├── world/
│   │   ├── WorldGenerator.ts    # Procedural map generation
│   │   ├── TileMap.ts           # Tilemap management
│   │   ├── Room.ts              # Room detection & stats
│   │   ├── Zone.ts              # Stockpile/growing zones
│   │   └── Season.ts            # Season & temperature
│   ├── entities/
│   │   ├── Pawn.ts              # Pawn entity class
│   │   ├── PawnGenerator.ts     # Random pawn generation
│   │   ├── Item.ts              # Item entity
│   │   ├── Building.ts          # Building entity
│   │   └── Projectile.ts       # Combat projectiles
│   ├── components/
│   │   ├── Needs.ts             # Hunger, Rest, Recreation
│   │   ├── Skills.ts            # Skill levels & XP
│   │   ├── Traits.ts            # Trait effects
│   │   ├── Mood.ts              # Thoughts & mood calculation
│   │   ├── Health.ts            # HP, injuries, body parts
│   │   ├── Inventory.ts         # Item carrying
│   │   └── Combat.ts            # Combat stats
│   ├── systems/
│   │   ├── NeedsSystem.ts       # Drain needs over time
│   │   ├── WorkSystem.ts        # Assign work from priorities
│   │   ├── MovementSystem.ts    # Pathfinding & movement
│   │   ├── MoodSystem.ts        # Calculate mood, trigger breaks
│   │   ├── CombatSystem.ts      # Handle attacks & damage
│   │   ├── BuildingSystem.ts    # Construction progress
│   │   ├── GrowthSystem.ts      # Crop growth
│   │   ├── TemperatureSystem.ts # Room temperatures
│   │   └── ResearchSystem.ts    # Research progress
│   ├── ai/
│   │   ├── Storyteller.ts       # Event dispatching AI
│   │   ├── PawnAI.ts            # Pawn decision-making
│   │   ├── RaiderAI.ts          # Enemy combat behavior
│   │   └── TaskFinder.ts        # Find best available task
│   ├── tasks/
│   │   ├── Task.ts              # Base task interface
│   │   ├── HaulTask.ts          # Move items to stockpile
│   │   ├── BuildTask.ts         # Construct blueprint
│   │   ├── CookTask.ts          # Cook meals
│   │   ├── GrowTask.ts          # Sow/harvest crops
│   │   ├── MineTask.ts          # Mine resources
│   │   ├── HuntTask.ts          # Hunt animals
│   │   ├── CleanTask.ts         # Clean filth
│   │   └── ResearchTask.ts      # Research at bench
│   ├── ui/
│   │   ├── HUD.ts               # Top resource bar
│   │   ├── PawnPanel.ts         # Selected pawn info
│   │   ├── BuildMenu.ts         # Building placement UI
│   │   ├── WorkTab.ts           # Work priority grid
│   │   ├── ResearchTab.ts       # Research tree UI
│   │   ├── Notifications.ts     # Event alerts
│   │   └── TimeControls.ts      # Pause/speed buttons
│   ├── managers/
│   │   ├── EntityManager.ts     # Track all entities
│   │   ├── TaskManager.ts       # Global task queue
│   │   ├── ResourceManager.ts   # Colony resource tracking
│   │   ├── EventBus.ts          # Pub/sub event system
│   │   └── SaveManager.ts       # Serialization & persistence
│   └── utils/
│       ├── Pathfinding.ts       # A* implementation
│       ├── Random.ts            # Seeded random utilities
│       ├── Math.ts              # Vector math, distances
│       └── Constants.ts         # Enums, type definitions
└── README.md
```

---

## 7. Estimated Timeline

### Summary

| Phase | Duration | Cumulative | Key Milestone |
|-------|----------|-----------|---------------|
| Phase 1: Foundation | 2 weeks | Week 2 | Pawn walks on generated map |
| Phase 2: Pawn Intelligence | 2 weeks | Week 4 | Autonomous pawns working |
| Phase 3: Building & Rooms | 2 weeks | Week 6 | Base building works |
| Phase 4: Events & Combat | 2 weeks | Week 8 | Raids happen, mood cascades |
| Phase 5: Polish & Save | 2 weeks | Week 10 | Complete MVP |

**Total: ~10 weeks for a solo developer (part-time ~20h/week)**  
**Total: ~5 weeks for a solo developer (full-time ~40h/week)**

### Risk Factors

| Risk | Mitigation |
|------|-----------|
| Pathfinding performance with many pawns | Use hierarchical A*, cache paths, limit recalculation frequency |
| Complex pawn AI bugs | Start simple (state machine), add complexity incrementally |
| Save/load state corruption | Design serializable from day 1, write tests for round-trip |
| Balancing difficulty | Expose all values as config, add debug GUI for tuning |
| Scope creep | Strict MVP feature list, "nice-to-have" goes to Phase 2 |
| Art assets | Use simple colored rectangles/geometric shapes initially, upgrade later |

---

## Decision Summary: What Makes This MVP Capture RimWorld's Essence

1. **Indirect Control** ✓ - Work priorities, not direct commands
2. **Cascading Systems** ✓ - Needs → Mood → Breaks → Colony crisis
3. **Unique Characters** ✓ - Traits + Skills + Passions = distinct pawns
4. **AI Storyteller** ✓ - Wealth-scaled events create drama
5. **Base Building** ✓ - Rooms affect mood, defense design matters
6. **Failure is Fun** ✓ - Mental breaks and raid disasters create stories
7. **Time Pressure** ✓ - Multiple needs competing for limited pawn-time

### What We're Deliberately CUTTING for MVP:
- No world map (single colony map only)
- No caravans or trading with other settlements
- No animal taming/livestock
- No drug system
- No diplomacy/factions (raiders are always hostile)
- No body-part-specific injuries (simple HP instead)
- No quality tiers on items (Normal quality only)
- No electricity/power grid (campfires for heat)
- No deep diplomacy (no prisoners/recruitment)

These can all be added in post-MVP phases once the core loop is proven fun.

---

## Next Steps

**Ready to start?** I recommend beginning with Phase 1:
1. Set up the Vite + TypeScript + Phaser 3 project
2. Generate the procedural tilemap
3. Get a pawn walking around with A* pathfinding
4. Implement the camera and basic UI shell

Shall I begin implementation?

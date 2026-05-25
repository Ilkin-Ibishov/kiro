# RimWorld: Comprehensive Game Research

## Overview

RimWorld is a colony management simulator developed by Ludeon Studios (Tynan Sylvester) where players guide crash-landed colonists on a distant planet. The game is explicitly designed as a **story generator** rather than a traditional game—its goal is to produce compelling emergent narratives through interconnected systems. Originally inspired by Dwarf Fortress, it adds accessibility, a top-down 2D view, and the innovative AI Storyteller system.

Sources: [RimWorld Wiki](https://rimworldwiki.com), [GDC 2017 Talk](https://gdcvault.com/play/1024232/-RimWorld-Contrarian-Ridiculous-and), [Polygon](https://www.polygon.com/23389122/rimworld-story-simulator-explained-gameplay-systems-crisis-breaks/), [Game Developer](https://www.gamedeveloper.com/design/how-i-rimworld-i-fleshes-out-the-i-dwarf-fortress-i-formula)

---

## 1. Core Gameplay Mechanics

### Colony Management


RimWorld is an **indirect control** game—players don't directly control colonists (called "pawns"). Instead, you set priorities, designate tasks, and manage zones. Pawns autonomously decide what to do based on their assigned work priorities, needs, and traits.

**Key Management Systems:**
- **Work Tab**: Assigns priority levels (1-4, with 1 being highest) across ~18 work types
- **Schedule Tab**: Divides each day into hours assigned as Sleep, Work, Recreation, or Anything
- **Zones**: Designated areas for stockpiles, growing zones, animal pens, and restricted areas
- **Bills System**: Production buildings use "bills" (work orders) to queue crafting tasks with filters

### Pawns/Colonists

Each pawn is a procedurally generated character with:

**Backstory** (two parts: childhood + adulthood):
- Determines which skills are boosted or restricted
- Some backstories permanently prevent certain work types (e.g., a "Medieval Lord" can't do manual labor)
- Creates narrative identity for each character

**Skills** (12 total, levels 0-20):
- Shooting, Melee, Construction, Mining, Cooking, Plants, Animals, Crafting, Artistic, Medical, Social, Intellectual
- Skills improve through practice (XP gain) and decay over time without use
- Each skill level grants improved speed/quality in relevant tasks
- Level 20 is the cap; high levels are significantly more effective

**Passions** (per skill):
- No passion: normal XP rate
- Minor passion (single flame 🔥): 1.5x XP gain + small mood boost while working
- Major passion (double flame 🔥🔥): 2x XP gain + larger mood boost while working

**Traits** (2-3 per pawn):
- Personality modifiers: Optimist (+6 mood), Pessimist (-6 mood), Psychopath, Kind, Volatile, etc.
- Ability modifiers: Industrious (+35% work speed), Lazy (-20% work speed), Jogger, Slowpoke
- Social traits: Beautiful, Ugly, Abrasive, Gay, Asexual
- Special: Pyromaniac (randomly starts fires), Bloodlust (mood bonus from killing)
- Some traits are mutually exclusive

### Needs System

Pawns have several needs bars that constantly drain and must be satisfied:

| Need | Effect if Unmet | How to Satisfy |
|------|----------------|----------------|
| **Food/Hunger** | Starvation → death | Eating meals, raw food |
| **Rest** | Collapse from exhaustion | Sleeping in beds |
| **Recreation/Joy** | -5/-10/-20 mood penalties | Recreation activities (10 types) |
| **Comfort** | Mild mood penalty | Sitting in chairs, sleeping in beds |
| **Beauty** | Mood penalty in ugly environments | Clean rooms, art, decorations |
| **Outdoors** | Some pawns need outdoor time | Spending time outside |
| **Space** | Mild penalty when cramped | Having walkable tiles nearby (radius 7) |

**Recreation Types** (10 categories):
- Solitary relaxation, social interaction, cerebral play, dexterity play, reading, television, telescope study, music, chemical consumption, food consumption
- Pawns develop "tolerance" to recreation types (diminishing returns), requiring variety

### Work Priorities System

The work tab has ~18 categories including:
1. Firefighting (emergency, always high priority)
2. Patient (being treated)
3. Doctor (treating others)
4. Patient bed rest
5. Basic/childcare
6. Warden (managing prisoners)
7. Handle (animal training/taming)
8. Cook
9. Hunt
10. Construct
11. Grow (farming)
12. Mine
13. Plant cut
14. Smith
15. Tailor
16. Art
17. Craft
18. Haul
19. Clean
20. Research

Pawns work left-to-right, top priority first. A pawn will always do its priority-1 tasks before priority-2 tasks. The system creates complex labor optimization puzzles.

---

## 2. World/Map Generation and Structure


### World Generation

RimWorld uses a **two-layer map system**:

**Layer 1: Planet/World Map** (global scale)
- Procedurally generated spherical planet divided into tiles/hexes
- Player can set overall planet size (30%, 50%, 100%)
- Planet seed + settings determine landmasses, rivers, ancient roads, faction settlements
- Generation process: land masses form → rivers → ancient civilization simulated → modern settlements placed
- Each tile has: biome, elevation, temperature, rainfall, faction control

**Layer 2: Local Map** (colony scale, ~275x275 tiles typical)
- Generated when a world tile is selected for landing
- Contains terrain features based on biome: mountains, rivers, hills, fertile soil
- Resources scattered: ore veins (steel, plasteel, gold, silver, uranium, jade, components)
- Flora and fauna appropriate to the biome
- Ancient structures/ruins may be present
- Steam geysers for geothermal power (typically 1-3 per map)

### Biomes

| Biome | Growing Season | Temperature | Challenge |
|-------|---------------|-------------|-----------|
| Temperate Forest | ~40/60 days | Moderate | Balanced, good starter |
| Tropical Rainforest | Year-round | Hot | Disease-heavy, dense jungle |
| Arid Shrubland | ~40/60 days - year | Hot/dry | Low fertility soil |
| Desert/Extreme Desert | Year-round (but harsh) | Very hot | Very little grows, sandstorms |
| Boreal Forest | 20-30/60 days | Cold | Short growing, cold winters |
| Tundra | 0-20/60 days | Very cold | Minimal growing, permafrost |
| Ice Sheet | None | Extreme cold | No outdoor growing possible |
| Sea Ice | None | Extreme cold | Hardest biome, no resources |

**Terrain Types:**
- Rich soil (140% fertility), regular soil (100%), gravel (70%), sand (variable)
- Stone types: granite, limestone, sandstone, slate, marble (each has different HP/beauty)
- Mountain rock (can be mined out for underground bases)
- Shallow/deep water, marsh, mud

**Map Features:**
- Hills and mountains (provide natural walls, overhead mountain for insect infestations)
- Rivers (can provide defensive barriers)
- Roads (increase travel speed)
- Ancient dangers (sealed ancient structures with threats + loot)
- Scattered ruins

### Seasons and Time

- Each season is 15 days long (60-day year)
- 4 seasons: Spring, Summer, Fall, Winter
- Temperature varies by latitude and season
- Growing season depends on temperature staying above freezing
- Day/night cycle: 24-hour days with lighting changes

---

## 3. Events and Storyteller AI System


### The Storyteller AI

This is RimWorld's most distinctive design innovation. Modeled after the AI Director from Left 4 Dead, the Storyteller doesn't randomly generate events—it curates them based on colony status to create dramatic narratives.

**Three Default Storytellers:**

1. **Cassandra Classic** (Rising Tension)
   - Creates gradually escalating difficulty
   - Alternates between threats and recovery periods
   - First event: always a single mad animal, then a single raider on Day 5
   - Cooldowns between major events ensure pacing
   - Most popular choice; provides traditional dramatic arc

2. **Phoebe Chillax** (Relaxed)
   - Longer cooldowns between events
   - Creates "false security" - events are less frequent but equally dangerous
   - Good for building-focused players
   - Still escalates, just more slowly

3. **Randy Random** (Chaos)
   - Checks if an event can fire every 1,000 game ticks (~2.5 times per RimWorld hour)
   - No pattern to event timing or severity
   - Can send back-to-back catastrophes or long peaceful stretches
   - If no major threat fired after 13 days, forces one
   - Most unpredictable; beloved by experienced players

### Event Decision Factors

The storyteller considers:
- **Colony wealth** (items, buildings, silver — PRIMARY driver of difficulty)
- **Colonist count** and combat animals
- **Time since last major event** (cooldown system)
- **Recent deaths/injuries** (mercy mechanics)
- **Difficulty setting** (Adventure Story through Losing is Fun)
- **Adaptation factor** (adjusts over time based on colony performance)

### Wealth-to-Raid Scaling

The critical mechanic: **your total colony wealth directly determines raid strength**.
- Between 14k-400k wealth: approximately 1 raid point per ~161 wealth
- More colonists = more raid points per wealth unit
- This creates a strategic tension: hoarding resources makes you stronger BUT draws stronger attacks
- "Wealth management" is an advanced strategy: deliberately keeping wealth low

### Event Types

**Threats:**
- Raids (various strategies: frontal assault, siege, sappers, drop pods)
- Manhunter packs (animals gone berserk)
- Infestations (insectoid hives spawn in mountain areas)
- Mechanoid clusters (Royalty DLC: drop-pod mechanoid bases)
- Solar flares (disable all electronics)
- Eclipses, toxic fallout, volcanic winter (environmental)
- Cold/heat snaps, psychic drones

**Opportunities:**
- Trader caravans arriving
- Wanderer joins (new colonist)
- Transport pod crash (potential recruit)
- Resource drop pods
- Quest offers (risk/reward scenarios)
- Cargo pods with resources

**Neutral:**
- Self-taming animals
- Weather changes
- Travelers passing through
- Short circuits (if wires run under rain)

### Difficulty Settings

Range from Peaceful (no threats) to Losing is Fun (500% threat scale):
- Threat scale: adjusts raid point multiplier (0%-500%)
- Major threats toggle
- Population control (desired colonist count)
- Adaptation settings

---

## 4. Combat System


### Combat Fundamentals

Combat uses a **real-time with pause** system. Players "draft" colonists to take direct positional control, then:
- Ranged pawns auto-fire at visible enemies
- Melee pawns must be manually positioned adjacent to enemies
- Adjacent enemies force melee combat even for ranged pawns
- Players can assign specific targets

### Cover System

Cover is the most critical combat mechanic:

| Cover Type | Miss Chance Bonus |
|-----------|-------------------|
| No cover | 0% |
| Chunk/Sandbag (low cover) | ~40-50% miss chance |
| Wall (high cover) | ~75% miss chance |
| Trees/rocks | ~25-50% varies |

- High cover (walls) blocks projectiles entirely AND prevents pass-through
- Pawns peek around corners to fire
- Cover only works against shots from the covered direction
- Defensive design revolves around creating favorable cover asymmetry

### Shooting Mechanics

Hit chance is calculated from:
- Shooter's **Shooting skill** (each level improves accuracy)
- Weapon's **accuracy** at given range (each weapon has different curves)
- **Distance** to target (most weapons lose accuracy at range)
- Target's **cover** percentage
- Shooter's **health** (injuries reduce manipulation → accuracy)
- **Weather** conditions (rain, fog reduce accuracy)
- **Lighting** (darkness reduces accuracy)
- Target **movement** (moving targets are harder to hit)

### Melee Combat

- Melee skill affects hit chance and dodge chance
- Melee attacks can: hit, miss, be dodged, or be parried
- Weapons have DPS (damage per second), AP (armor penetration), and damage type
- Damage types: Sharp (cut/stab), Blunt (crush)
- Melee pawns can "block" enemies from reaching ranged pawns

### Armor System

- Armor has two stats: Sharp armor and Blunt armor (percentage-based)
- When hit, a roll determines: deflected (reduced damage), partially penetrated, or fully penetrated
- Armor covers specific body parts
- Layers: skin layer, middle layer, outer layer, shell layer (can stack)

### Body Part System (Critical for Combat)

Damage targets specific body parts:
- **Head, Neck, Torso** (vital - damage here can be lethal)
- **Arms** (left/right) → affect manipulation → shooting/crafting
- **Legs** (left/right) → affect movement speed
- **Eyes, Ears, Nose, Jaw** → affect specific capacities
- **Organs** (heart, liver, kidneys, lungs, brain, stomach, spine)

Injuries reduce body part efficiency proportionally:
- An arm at 15/30 HP = 50% efficiency → -25% manipulation (each arm = 50%)
- Loss of both legs = immobile
- Loss of brain/heart/both lungs = death

### Raid Strategies

Raiders use different approaches based on type and technology:
1. **Frontal assault**: Direct charge at colony
2. **Siege**: Set up mortars at a distance, shell the colony
3. **Sappers**: Mine through walls to bypass defenses (ignore killboxes)
4. **Drop pods**: Land directly inside the base
5. **Breach**: Use special breach weapons (axes, grenades) to break in
6. **Mechanoid assault**: Pure mechanical enemies, very tough

### Defense Design

Players commonly build:
- **Killboxes**: Funneled corridors with traps and cover asymmetry
- **Turrets**: Automated defenses (mini-turrets, autocannons, uranium slugs)
- **Traps**: Spike traps (one-use), IED traps
- **Walls and embrasures**: Layered defensive perimeters
- **Mortars**: Long-range indirect fire
- **Sandbags**: Low cover for defenders

---

## 5. Research/Tech Tree


### Research System

Research is performed at Research Benches by pawns assigned to the "Research" work type. It uses the **Intellectual** skill—higher skill = faster research.

**Tech Levels** (ascending):
1. **Neolithic** (tribal) — bows, tribal wear, basic medicine
2. **Medieval** — smithing, basic fabrication, better armor
3. **Industrial** — electricity, guns, modern medicine, machining
4. **Spacer** — advanced components, power armor, bionics
5. **Ultra** — archotech, glitterworld technology (mostly found/traded, not researched)

### Research Structure

- Presented as a directed graph (tech tree) with prerequisites
- Earlier research on the left, later on the right
- Most projects have prerequisite projects that must be completed first
- Research points (cost) range from ~500 to 4000+ for advanced techs

**Key Research Categories:**
- **Power**: Solar panels → Wind turbines → Geothermal → Batteries → Watermill
- **Production**: Stonecutting → Smithing → Machining → Fabrication
- **Weapons**: Recurve bow → Gun turrets → Blowback operation → Gas operation → Precision rifles → Charged weapons
- **Armor**: Flak armor → Marine armor → Power armor (Spacer level)
- **Medicine**: Medicine production → Microelectronics → Vitals monitor → Biosculpter pod
- **Electronics**: Microelectronics → Multi-analyzer → Transport pod → Ship building
- **Food**: Brewery → Drug labs → Nutrient paste → Hydroponics

### Research Benches

- **Simple research bench**: Can research up to Industrial tech
- **Hi-tech research bench**: Required for Spacer+ tech (requires Microelectronics research)
- **Multi-analyzer**: Addon that speeds research (+10%) and unlocks some techs

### Research Speed Factors

- Intellectual skill level of researcher
- Research bench type (simple vs hi-tech)
- Research bench quality
- Room cleanliness (affects research speed)
- Multi-analyzer present (+10%)
- Tech level penalty (tribes start with penalty to industrial+ research)

---

## 6. Resource Gathering, Crafting, and Trade


### Resource Types

**Raw Materials:**
- **Steel** (most common building/crafting material, mined or from slag)
- **Wood** (from trees, used for early buildings, burns easily)
- **Stone blocks** (from stone chunks, fire-resistant, multiple types)
- **Plasteel** (advanced material, very strong, mined rarely or purchased)
- **Uranium** (rare, for advanced weapons/power)
- **Gold/Silver** (currency and luxury materials)
- **Jade** (decorative, very beautiful)
- **Components** (mechanical parts for machines, precious early game)
- **Advanced components** (rare, for advanced tech)

**Organic Resources:**
- **Cloth, Devilstrand, Hyperweave** (textiles for clothing)
- **Leather** (from butchered animals, many subtypes)
- **Chemfuel** (liquid fuel for generators, explosives)
- **Neutroamine** (rare chemical, must be traded for, needed for medicine)

**Food Resources:**
- 5 main crops: Rice (fast), Corn (slow but efficient), Potatoes (poor soil tolerant), Haygrass (animal feed), Strawberries (eaten raw)
- Meat (from hunting/butchering)
- Milk, eggs (from livestock)

### Gathering Methods

- **Mining**: Designated mining on visible ore veins (Steel, Plasteel, Gold, Silver, Uranium, Jade)
- **Deep drilling**: Late-game tech to access underground resources
- **Harvesting**: Cutting trees for wood, harvesting wild plants
- **Farming**: Planting growing zones with specific crops
- **Hunting**: Killing wild animals for meat + leather
- **Butchering**: Processing animal corpses at butcher table

### Crafting System

Crafting uses **Production Buildings** with **Bills** (work orders):

| Building | Products |
|----------|----------|
| Stonecutter's table | Stone blocks |
| Butcher table | Meat + leather from corpses |
| Cook stove | Meals (simple, fine, lavish) |
| Nutrient paste dispenser | Instant nutrient paste (no cook needed) |
| Smithy | Basic weapons, tools |
| Machining table | Guns, advanced items |
| Tailoring bench | Clothing, armor |
| Fabrication bench | Advanced components, bionics |
| Drug lab | Medicine, drugs |
| Art bench | Sculptures (sell for profit or improve room beauty) |
| Brewery | Beer production |

**Quality System** (affects all crafted items):
- 7 quality levels: Awful → Poor → Normal → Good → Excellent → Masterwork → Legendary
- Quality determined by: crafter's relevant skill + random roll + inspiration
- Higher quality = better stats (damage, armor, beauty, market value)
- Legendary items can only be crafted during "Inspired Creativity" mental states

**Quality Effects:**
| Quality | Beauty Factor | Market Value Factor | Deterioration Rate |
|---------|--------------|--------------------|--------------------|
| Awful | -0.1 | 0.50 | 2.00x |
| Poor | 0.5 | 0.75 | 1.50x |
| Normal | 1.0 | 1.00 | 1.00x |
| Good | 2.0 | 1.25 | 0.80x |
| Excellent | 3.0 | 1.50 | 0.60x |
| Masterwork | 5.0 | 2.50 | 0.30x |
| Legendary | 8.0 | 5.00 | 0.10x |

### Trade System

**Silver** is the universal currency. Trading methods:
1. **Visiting trade caravans** (pass through colony, limited inventory)
2. **Orbital trade ships** (via comms console, no physical presence)
3. **Player caravans** (send colonists to faction bases to trade)
4. **Settlements** (visit allied faction bases for trading)

**Trade Mechanics:**
- No "buy low, sell high" arbitrage—prices are fairly fixed
- Buy price is always higher than sell price (spread)
- Trade Price Improvement stat (from Social skill): better deals
- Faction bases offer +2% Trade Price Improvement
- Trading with factions improves goodwill (+1 per 500 silver traded)
- Certain traders only accept certain item categories (bulk goods, combat, exotic, etc.)

**Money-Making Strategies:**
- Drug production (Flake, Yayo from Psychoid plants—high value, low weight)
- Art sculptures (high-skill artists produce extremely valuable items)
- Textile crafting (Devilstrand clothing)
- Organ harvesting (dark but profitable)
- Weapon/armor production

---

## 7. Mood/Mental Health System


### Mood System

Mood is represented as a percentage bar (0-100%) in the Needs tab. It's the sum of all active "thoughts" (positive and negative modifiers).

**Mood moves toward its target** at:
- +12 per in-game hour when increasing
- -8 per in-game hour when decreasing

### Thoughts System

Each thought has a mood value and duration. Examples:

**Positive Thoughts (Buffs):**
- Ate fine meal: +5 (lasts 1 day)
- Ate lavish meal: +12 (lasts 1 day)
- Impressive bedroom: +2 to +8 (based on impressiveness)
- Impressive dining/rec room: +1 to +6
- Beautiful environment: +1 to +15
- Got married: +10 (10 days)
- Comfortable: +3 to +9
- Nuzzled by animal: +4 (1 day)
- New colony optimism: +10 (decays over 5 days)

**Negative Thoughts (Debuffs):**
- Ate without table: -3 (!) (infamous meme in community)
- Ate raw food: -7
- Witnessed death: -5 to -8
- Colonist died: -5 to -20+ (based on relationship closeness)
- Ugly environment: -1 to -15
- Slept on the ground: -4
- In the dark: -5
- Disturbed sleep: -3
- Pain: -5 to -15 (based on severity)
- Observed corpse: -4
- Saw rotting corpse: -6
- Recreation deprived: -20

### Mental Break Thresholds

When mood drops below certain thresholds, mental breaks can occur:

| Threshold | Mood Level | Severity |
|-----------|-----------|----------|
| Minor break | Below 35% (default) | Mild disruptions |
| Major break | Below 25% | Serious problems |
| Extreme break | Below 5% | Catastrophic |

**Minor Break Examples:**
- Food binge (eats all food)
- Hide in room (refuses to work)
- Sad wander (wanders aimlessly)
- Insulting spree

**Major Break Examples:**
- Psychotic wander (ignores all assignments for days)
- Tantrum (destroys valuable items randomly)
- Drug binge (takes all available drugs)

**Extreme Break Examples:**
- Berserk (attacks everyone nearby)
- Catatonic (collapses, unresponsive for days)
- Murder attempt (targets a specific colonist)
- Run wild (leaves colony, becomes feral)

### Inspirations (Positive Extreme)

When mood is high (>85%) for extended time, pawns can get **inspirations**:
- Inspired Creativity → guaranteed Masterwork/Legendary quality item
- Inspired Recruitment → guaranteed prisoner recruitment
- Inspired Surgery → guaranteed surgery success
- Inspired Trade → better trade prices
- Inspired Taming → guaranteed animal taming

### The Cascade Effect

This is the core of RimWorld's emergent drama:
1. A colonist gets hurt → can't work → colony produces less
2. Other colonists overworked → recreation deprived → mood drops
3. Dirty colony (no cleaner) → ugly environment debuff → more mood drops
4. A pawn breaks → destroys food supply → now everyone is hungry
5. Hunger + debuffs → more breaks → colony spiral

This interconnected system is what generates the stories RimWorld is famous for.

### Relationships and Social

Pawns form opinions of each other through interactions:
- Regular conversations happen during work (Social skill matters)
- Opinions range from -100 to +100
- Relationship types: rival, friend, lover, fiancé, spouse
- Breakups cause significant mood debuffs
- Deaths of loved ones cause major mood hits
- Social fights can break out between pawns who dislike each other

### Drug and Addiction

Drugs interact heavily with mood:
- **Smokeleaf**: +15 mood, reduced consciousness, minor addiction risk
- **Beer**: +10 mood, reduced capacities, moderate addiction risk
- **Flake/Yayo**: +35 mood, highly addictive
- **Go-juice**: Pain suppression, speed boost, very addictive
- **Luciferium**: Massive stat boosts, 100% addiction, MUST take regularly or die

Drug policies can be set per-colonist (frequency limits, situations like "only if mood below X").

---

## 8. Factions and Diplomacy


### Faction Types

World generation creates multiple AI factions:

**Friendly/Neutral Factions (relationship can vary):**
- **Outlander civil** (industrial tech, traders)
- **Outlander rough** (industrial, more aggressive)
- **Tribal factions** (neolithic tech, large numbers)
- **Empire** (Royalty DLC - advanced, hierarchical)

**Permanently Hostile:**
- **Pirates/Raiders** (always attack, can't befriend)
- **Mechanoids** (ancient machines, always hostile)
- **Insectoids** (hive creatures in mountains)

### Goodwill System

Faction relations measured by "goodwill" (-100 to +100):
- **Allied** (+75 and above): Send reinforcements, trade caravans
- **Neutral** (-74 to +74): May trade, won't attack
- **Hostile** (-75 and below): Will raid your colony

**Ways to Increase Goodwill:**
- Trading (+1 per 500 silver traded)
- Gifts of silver/items (variable)
- Fulfilling trade requests (+12 per request)
- Destroying mutual enemy outposts (+8)
- Releasing prisoners from that faction (+12 per prisoner)
- Destroying hostile faction bases (+20)

**Ways to Decrease Goodwill:**
- Attacking their caravans or bases (large penalties)
- Killing their members (-5 per kill, -25 for leaders)
- Capturing their members
- Refusing to help during events
- Some demanded tribute refusals

### Faction Interactions

- **Trade caravans**: Arrive periodically, buy/sell goods
- **Military aid**: Allied factions can send troops when requested
- **Quests**: Factions offer quests with rewards and consequences
- **Raids**: Hostile factions send raid parties
- **Gift-giving**: Send gifts via transport pods to improve relations
- **Faction bases**: Can be visited for trade or raided for resources

### Prisoners and Recruitment

Captured raiders/visitors can be:
- **Recruited** (warden talks to them daily until they join, based on Social skill)
- **Released** (improves faction relations by +12)
- **Sold as slaves** (profit but moral consequences)
- **Organ harvested** (extreme profit, massive mood debuffs for non-psychopaths)
- **Executed** (removes threat)

---

## 9. Building and Base Construction


### Building Mechanics

Construction requires:
1. **Materials** (wood, steel, stone blocks, etc.)
2. **Construction skill** (affects speed and failure chance)
3. **Blueprint placement** (player designates where to build)
4. **Builder** (pawn with Construction work assigned goes and builds)

**Construction Failure:**
- Low-skill builders can fail mid-construction
- Failed construction wastes some materials
- Higher skill = lower failure chance
- Critical: can collapse roofs, damage structures

### Room System

Enclosed spaces are automatically recognized as "rooms" with stats:

**Room Stats:**
- **Impressiveness**: Combined rating from all other stats (affects mood buffs)
- **Wealth**: Total value of items/buildings in room
- **Cleanliness**: How clean (affected by dirt, blood, filth)
- **Beauty**: Average beauty of all tiles and items in room
- **Space**: Room size in tiles

**Room Types (determined by contents):**
- Bedroom (bed)
- Barracks (multiple beds)
- Dining room (table + chairs)
- Recreation room (joy objects)
- Hospital (medical beds)
- Prison cell (prisoner bed)
- Laboratory (research benches)
- Workshop (production buildings)
- Freezer (cooled below 0°C for food storage)
- Throne room (Royalty DLC)

**Room Size Effects:**
- Rooms must be fully enclosed (walls + door + roof)
- Maximum roofable area without support: ~400 tiles
- Larger rooms = higher Space stat = better impressiveness
- But larger rooms are harder to heat/cool efficiently

### Temperature System

Every enclosed room has its own temperature:
- Temperature gradually equalizes with outdoors through walls
- Open doors/vents increase heat exchange rate
- **Heaters**: Raise room temperature (consume power)
- **Coolers**: Lower room temperature (must vent heat outside)
- **Campfires/passive coolers**: Non-electric alternatives
- **Geothermal vents**: Heat nearby areas naturally

**Temperature Effects:**
- Comfortable range: ~16°C to 26°C for most pawns
- Below 0°C: hypothermia risk, freezes food (intentional for fridges)
- Above 40°C: heatstroke risk
- Extreme cold/heat = rapid death

### Power System

Electricity is required for most advanced buildings:

**Generators:**
- Solar panel: 1,700W during daylight, 0W at night
- Wind turbine: 0-3,000W depending on wind, needs clear area
- Geothermal generator: Constant 3,600W, requires steam geyser
- Wood-fired generator: 1,000W, consumes wood
- Chemfuel generator: 1,000W, consumes chemfuel
- Watermill: Constant power from rivers

**Storage:**
- Batteries: Store excess power, 50% efficiency, can short-circuit in rain (zzzt event)

**Distribution:**
- Power conduits: Transmit power up to 6 tiles
- Must connect generators → conduits → appliances
- Switch components for on/off control

**Key Consumers:**
- Coolers, heaters, lights, turrets, research benches, fabrication benches, hydroponics, comms console

### Material Properties

| Material | HP Factor | Beauty | Flammability | Best For |
|----------|-----------|--------|--------------|----------|
| Wood | 0.65x | 0 | High | Early buildings |
| Steel | 1.0x | 0 | None | General construction |
| Granite | 1.7x | 0 | None | Outer walls (strongest) |
| Marble | 1.0x | +1 | None | Interior (beauty bonus) |
| Limestone | 1.55x | 0 | None | Walls (good HP) |
| Slate | 1.1x | 0 | None | Walls |
| Sandstone | 1.0x | 0 | None | Easy to work |
| Plasteel | 2.8x | 0 | None | Best doors/critical walls |
| Gold | 0.6x | +20 | None | Decorative items |
| Silver | 0.7x | +6 | None | Decorative |
| Jade | 0.5x | +10 | None | Sculptures/decoration |

### Base Design Patterns

Common approaches:
- **Mountain base**: Mined into mountain (infestation risk, natural defense)
- **Open plains base**: Flat construction (full control, vulnerable to sieges)
- **Modular corridors**: Central hallway with branching rooms
- **Killbox defense**: Single choke point with traps/turrets
- **Courtyard style**: Central open area surrounded by buildings

---

## 10. What Makes RimWorld Unique and Fun


### Design Philosophy: "Story Generator, Not Game"

Tynan Sylvester explicitly defined RimWorld NOT as a game but as a **story generator**. At GDC 2017, he explained that forcing the team into this frame opened entirely new mechanisms for compelling play. The goal isn't "winning"—it's generating memorable, unique narratives.

### Key Design Principles

1. **Interconnected Systems Create Emergent Drama**
   - Every system affects every other system
   - A single injury cascades: hurt pawn → can't work → colony understaffed → dirty rooms → mood drops → mental breaks → colony spiral
   - This creates stories players tell each other: "My best cook lost an arm in a raid, then everyone got food poisoning from the replacement cook, then..."

2. **No Optimal Path**
   - Every choice has tradeoffs (wealth management vs. quality of life)
   - Every pawn composition creates different challenges
   - Every biome changes the entire strategic landscape
   - Replayability is nearly infinite

3. **Failure is Interesting**
   - Colony deaths generate the best stories
   - The game makes losing entertaining, not punishing
   - "Losing is Fun" is literally a difficulty setting name
   - Players share disaster stories as much as success stories

4. **Characters You Care About**
   - Procedural backstories + traits create unique individuals
   - Watching relationships form organically
   - The loss of a favorite colonist carries real emotional weight
   - Pawns feel like people with quirks, not interchangeable units

5. **Moral Dilemmas**
   - Organ harvesting is profitable but causes mood penalties
   - Cannibalism solves food crises but breaks most colonists' minds
   - War crimes are mechanically viable but have consequences
   - Drug production: profitable but addiction risks for own colonists
   - These aren't scripted—they emerge from system interactions

6. **The AI Storyteller Invisible Hand**
   - Players feel they're playing against a living world, not a static difficulty curve
   - Dramatic tension is algorithmically maintained
   - Recovery periods feel earned, not arbitrary
   - Each storyteller creates a genuinely different experience

### What Creates the "One More Turn" Feeling

- Always something to do: build, research, craft, defend
- Unpredictability: never knowing what event comes next
- Investment: caring about your colonists' wellbeing
- Creative expression: base design is both strategic and artistic
- Problem-solving: each crisis requires different solutions
- Progression: tech tree gives constant sense of advancement

### The Community's Beloved Aspects

- **Memes**: "Ate without table -3" (players joke about this tiny but constant mood hit)
- **War crimes**: The game's neutral stance on morally dark strategies is beloved
- **Stories**: Players write multi-page stories of colony adventures
- **Modding**: 30,000+ Steam Workshop mods (shows engagement depth)
- **Replay value**: 1000+ hours is common in player reviews

### Comparison to Similar Games

| Feature | RimWorld | Dwarf Fortress | Prison Architect |
|---------|----------|----------------|-----------------|
| Visual style | 2D top-down, clean | ASCII/tiles | 2D top-down |
| Accessibility | High | Very low | High |
| Complexity | High | Extreme | Medium |
| Story generation | Excellent (AI Storyteller) | Excellent (emergent) | Low |
| Modding | Excellent | Limited | Good |
| Combat depth | Good | Extreme | Basic |
| Emotional attachment | Very high | High | Low |

---

## MVP Browser-Based Version: Essential Systems to Capture

To capture the essence of RimWorld in an MVP, these systems are CRITICAL (ordered by importance):

### Must-Have (Core Identity):

1. **Pawn system** with traits, skills, backstories, and passions
2. **Needs system** (hunger, rest, recreation, mood)
3. **Work priorities** with indirect control
4. **Mood/mental break system** (thoughts as buffs/debuffs, break thresholds)
5. **Storyteller AI** dispatching events based on colony wealth/time
6. **Basic combat** with cover mechanics and drafting
7. **Building/rooms** with impressiveness affecting mood
8. **Resource gathering** (mining, farming, hunting)
9. **Basic research tree** (unlock progression)
10. **Temperature and seasons** (growing seasons, freezing food)

### Important (Second Priority):

11. **Crafting with quality system**
12. **Factions and basic trade**
13. **Power system** (solar/wind/batteries)
14. **Health/injury system** with body parts
15. **Social relationships** between pawns
16. **Multiple biomes** for world generation
17. **Raids with different strategies**

### Nice-to-Have (Enhanced Experience):

18. **Drug/addiction system**
19. **Animals** (taming, livestock, hunting)
20. **Deep diplomacy** (goodwill, prisoners, recruitment)
21. **Multiple end-game conditions**
22. **Caravan system** (world map travel)
23. **Advanced raid types** (sieges, drop pods, sappers)

### Core Design Rules for an MVP:

- **Systems must interconnect**: The magic is in cascading effects, not isolated mechanics
- **Indirect control is sacred**: Players set priorities, pawns decide actions
- **Stories over strategy**: Balance should favor interesting situations over optimal play
- **Failure should be fun**: Make colony disasters entertaining to witness
- **Characters must feel unique**: Even 3 starting pawns should feel distinct through traits
- **Wealth = difficulty**: This single mechanic creates RimWorld's strategic tension
- **Time pressure creates drama**: Multiple urgent needs competing for limited pawn-time

---

*Content was rephrased for compliance with licensing restrictions. Sources include rimworldwiki.com, polygon.com, gamedeveloper.com, rockpapershotgun.com, and the official RimWorld GDC talks.*

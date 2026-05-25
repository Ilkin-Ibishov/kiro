import { TraitDef, WorkType } from './types';

export const TRAIT_POOL: TraitDef[] = [
  {
    id: 'industrious',
    label: 'Industrious',
    description: 'Works significantly faster than most.',
    moodOffset: 0,
    workSpeedFactor: 1.35,
    disabledWork: [],
  },
  {
    id: 'lazy',
    label: 'Lazy',
    description: 'Works slower than most people.',
    moodOffset: 0,
    workSpeedFactor: 0.8,
    disabledWork: [],
  },
  {
    id: 'optimist',
    label: 'Optimist',
    description: 'Always sees the bright side of life.',
    moodOffset: 6,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'pessimist',
    label: 'Pessimist',
    description: 'Tends to see the dark side of everything.',
    moodOffset: -6,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'tough',
    label: 'Tough',
    description: 'Takes less damage from attacks.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'wimp',
    label: 'Wimp',
    description: 'Goes down easily from pain.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'kind',
    label: 'Kind',
    description: 'Naturally gentle and considerate.',
    moodOffset: 2,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'abrasive',
    label: 'Abrasive',
    description: 'Tends to rub people the wrong way.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'jogger',
    label: 'Jogger',
    description: 'Moves significantly faster.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'slowpoke',
    label: 'Slowpoke',
    description: 'Moves slower than most.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'iron_willed',
    label: 'Iron-Willed',
    description: 'Extremely resistant to mental breaks.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'volatile',
    label: 'Volatile',
    description: 'Prone to mental breaks.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'night_owl',
    label: 'Night Owl',
    description: 'Prefers working at night.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'green_thumb',
    label: 'Green Thumb',
    description: 'Has a natural talent for growing plants.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [],
  },
  {
    id: 'incapable_violence',
    label: 'Non-Violent',
    description: 'Refuses to engage in any violence.',
    moodOffset: 0,
    workSpeedFactor: 1.0,
    disabledWork: [WorkType.Hunt],
  },
];

// Names for random generation
export const FIRST_NAMES = [
  'Alex', 'Jordan', 'Morgan', 'Riley', 'Casey',
  'Avery', 'Quinn', 'Sage', 'Rowan', 'Harper',
  'Blake', 'Drew', 'Finley', 'Kit', 'Nico',
  'Remy', 'Sasha', 'Tatum', 'Val', 'Wren',
  'Ash', 'Briar', 'Cleo', 'Dex', 'Ellis',
  'Fern', 'Grey', 'Haven', 'Indigo', 'Juno',
];

export const LAST_NAMES = [
  'Stone', 'Wolf', 'Cross', 'Hart', 'Black',
  'Reed', 'Storm', 'Frost', 'Vale', 'Drake',
  'Thorn', 'Marsh', 'Swift', 'Crane', 'Ash',
  'Cole', 'Pike', 'Wren', 'Stark', 'Voss',
  'Knox', 'Graves', 'Moon', 'Steele', 'Rowe',
];

export const NICKNAMES = [
  'Ace', 'Boss', 'Doc', 'Flash', 'Ghost',
  'Hawk', 'Ice', 'Jazz', 'Lucky', 'Mac',
  'Nova', 'Patch', 'Rex', 'Skip', 'Tank',
  'Viper', 'Chip', 'Blaze', 'Scout', 'Tex',
];

/**
 * Story Mode — PvE campaign with 5 Acts.
 * Each act has themed encounters against AI opponents.
 * Progress persists to localStorage + server sync.
 */

export interface Encounter {
  id: string;
  name: string;
  description: string;
  opponent: string; // card ID of the AI opponent
  difficulty: 'easy' | 'medium' | 'hard';
  narrative: string;
}

export interface Act {
  id: number;
  name: string;
  setting: string;
  description: string;
  encounters: Encounter[];
}

export interface StoryProgress {
  currentAct: number;
  completedEncounters: string[];
  totalStars: number; // 1-3 stars per encounter
}

const STORAGE_KEY = 'inspired-mile-story';

export const ACTS: Act[] = [
  {
    id: 1,
    name: 'The Streets of Verona',
    setting: 'Verona',
    description: 'Begin your journey in the sun-drenched streets where Montagues and Capulets clash.',
    encounters: [
      { id: '1-1', name: 'Street Brawl', description: 'A Capulet servant challenges you.', opponent: 'CA-002', difficulty: 'easy', narrative: 'The morning air is thick with tension. A Capulet servant blocks your path, hand on his sword hilt. "Do you bite your thumb at me, sir?"' },
      { id: '1-2', name: 'The Nurse\'s Riddle', description: 'Answer the Nurse\'s wordplay challenge.', opponent: 'VC-003', difficulty: 'easy', narrative: 'The Nurse waddles toward you, chuckling. "Young one, if you seek Romeo, you must first prove your wit is sharp enough for Verona\'s courts."' },
      { id: '1-3', name: 'Mercutio\'s Challenge', description: 'Face the silver-tongued Mercutio.', opponent: 'MO-002', difficulty: 'medium', narrative: '"A plague on both your houses!" Mercutio cries, but his eyes sparkle. "Come, match me word for word, and I shall tell you of Queen Mab."' },
      { id: '1-4', name: 'The Prince\'s Judgment', description: 'Prove your worth before Prince Escalus.', opponent: 'VC-001', difficulty: 'medium', narrative: 'Prince Escalus summons you to the palace. "Too many have died in these streets. Show me you wield words, not swords, and I will grant you passage."' },
    ],
  },
  {
    id: 2,
    name: 'The Halls of Elsinore',
    setting: 'Denmark',
    description: 'Something is rotten in the state of Denmark. Unravel the court\'s dark secrets.',
    encounters: [
      { id: '2-1', name: 'The Ghost\'s Warning', description: 'Decipher the ghost\'s cryptic verse.', opponent: 'DC-003', difficulty: 'medium', narrative: 'On the battlements at midnight, a spectral figure appears. The dead king\'s ghost — or is it? The spirit speaks in riddles that only a true wordsmith can untangle.' },
      { id: '2-2', name: 'Ophelia\'s Garden', description: 'A poetic duel among the flowers.', opponent: 'DC-002', difficulty: 'easy', narrative: 'In the castle garden, Ophelia weaves flower crowns and speaks in the language of blooms. "There\'s rosemary, that\'s for remembrance. Can you read my floral verses?"' },
      { id: '2-3', name: 'The Mousetrap', description: 'Outsmart the cunning King Claudius.', opponent: 'DC-003', difficulty: 'hard', narrative: '"The play\'s the thing wherein I\'ll catch the conscience of the king." You must perform a verse so piercing that truth itself takes the stage.' },
      { id: '2-4', name: 'Hamlet\'s Soliloquy', description: 'Face the prince himself in a battle of words.', opponent: 'DC-001', difficulty: 'hard', narrative: 'In the great hall, Hamlet paces. "To be, or not to be..." He turns to you. "But what is YOUR answer, stranger? Speak, and let the cosmos judge."' },
    ],
  },
  {
    id: 3,
    name: 'The Enchanted Forest',
    setting: 'Forest of Arden',
    description: 'Wander through a magical wood where fairies play and mortals dream.',
    encounters: [
      { id: '3-1', name: 'Puck\'s Pranks', description: 'Outwit the mischievous sprite.', opponent: 'FA-001', difficulty: 'easy', narrative: '"Lord, what fools these mortals be!" Puck somersaults from a mushroom ring. "Catch me in a verse, mortal, and I\'ll lead you to the fairy queen."' },
      { id: '3-2', name: 'Bottom\'s Dream', description: 'Navigate a dreamer\'s riddle.', opponent: 'FA-004', difficulty: 'medium', narrative: 'Bottom stumbles through the trees, half-man, half-donkey, entirely confused. "I have had a most rare vision! Help me speak it, and I shall share the queen\'s favor."' },
      { id: '3-3', name: 'Titania\'s Court', description: 'Perform before the fairy queen.', opponent: 'FA-002', difficulty: 'medium', narrative: 'The fairy queen reclines on a bed of moonflowers. "Mortal, your kind amuse me. Weave words that shimmer like starlight, and I shall grant you a boon."' },
      { id: '3-4', name: 'Oberon\'s Trial', description: 'Face the fairy king\'s judgment.', opponent: 'FA-003', difficulty: 'hard', narrative: 'Oberon materializes from shadow. "You have danced through my domain uninvited. Only mastery of language earns safe passage. Begin."' },
    ],
  },
  {
    id: 4,
    name: 'Tempest Island',
    setting: 'The Tempest',
    description: 'Shipwrecked on a mysterious island ruled by a powerful sorcerer.',
    encounters: [
      { id: '4-1', name: 'Caliban\'s Rage', description: 'Survive Caliban\'s fury.', opponent: 'TP-003', difficulty: 'medium', narrative: '"This island\'s mine!" Caliban howls from his cave. "You taught me language, and my profit on\'t is, I know how to curse. Let us see whose curses ring truer."' },
      { id: '4-2', name: 'Ariel\'s Song', description: 'Match the spirit\'s ethereal verse.', opponent: 'TP-002', difficulty: 'medium', narrative: 'Ariel floats on the wind, singing of coral bones and sea-changes. "Full fathom five... Can you sing of depths I have not seen, mortal?"' },
      { id: '4-3', name: 'Miranda\'s Wonder', description: 'Impress Prospero\'s daughter.', opponent: 'TP-004', difficulty: 'easy', narrative: '"O brave new world, that has such people in\'t!" Miranda gasps at the sight of you. "Tell me of the world beyond these shores in verse."' },
      { id: '4-4', name: 'Prospero\'s Final Test', description: 'Face the sorcerer-king himself.', opponent: 'TP-001', difficulty: 'hard', narrative: 'Prospero stands at the island\'s peak, staff raised. "Every third thought shall be my grave. But first — show me that language itself is magic enough."' },
    ],
  },
  {
    id: 5,
    name: 'The Globe Theatre',
    setting: 'London',
    description: 'The final act. Face Shakespeare\'s greatest characters on the world\'s stage.',
    encounters: [
      { id: '5-1', name: 'The Scottish King', description: 'Face the bloody Macbeth.', opponent: 'SC-001', difficulty: 'hard', narrative: 'The stage is set for tragedy. Macbeth stands bloodied, crown askew. "Tomorrow, and tomorrow, and tomorrow..." Can you match the weight of his despair?' },
      { id: '5-2', name: 'Rome\'s Betrayal', description: 'Debate with Brutus himself.', opponent: 'RM-001', difficulty: 'hard', narrative: '"Not that I loved Caesar less, but that I loved Rome more." Brutus turns to you from the Senate steps. "Convince me, stranger, that words can mend what daggers broke."' },
      // Not The Sonnet Man: a real performer's persona, which the game neither deals to its opponent nor gives invented lines
      // (owner decision D-04, 2026-11-19; doc 07 §6). Mark Antony closes the Roman story Brutus opens in 5-2.
      { id: '5-3', name: 'The Final Bow', description: 'Face Mark Antony in the ultimate battle.', opponent: 'RM-003', difficulty: 'hard', narrative: 'The Globe Theatre falls silent. A single spotlight illuminates Mark Antony himself. "Friends, Romans, countrymen, lend me your ears! You have played your part well. Now — one last verse, and the curtain falls."' },
    ],
  },
];

function defaultProgress(): StoryProgress {
  return { currentAct: 1, completedEncounters: [], totalStars: 0 };
}

export function getStoryProgress(): StoryProgress {
  if (typeof window === 'undefined') return defaultProgress();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProgress();
    return { ...defaultProgress(), ...JSON.parse(raw) };
  } catch {
    return defaultProgress();
  }
}

function saveStoryProgress(progress: StoryProgress): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch { /* quota */ }
}

/** Mark an encounter as completed */
export function completeEncounter(encounterId: string, stars: number): StoryProgress {
  const progress = getStoryProgress();
  if (!progress.completedEncounters.includes(encounterId)) {
    progress.completedEncounters.push(encounterId);
    progress.totalStars += Math.min(3, Math.max(1, stars));
  }

  // Check if current act is complete and advance
  const currentAct = ACTS.find(a => a.id === progress.currentAct);
  if (currentAct) {
    const allDone = currentAct.encounters.every(e =>
      progress.completedEncounters.includes(e.id)
    );
    if (allDone && progress.currentAct < ACTS.length) {
      progress.currentAct += 1;
    }
  }

  saveStoryProgress(progress);
  return progress;
}

/** Check if an encounter is unlocked (all previous encounters in the act must be completed) */
export function isEncounterUnlocked(encounterId: string): boolean {
  const progress = getStoryProgress();

  for (const act of ACTS) {
    if (act.id > progress.currentAct) return false;
    for (const encounter of act.encounters) {
      if (encounter.id === encounterId) return true;
      if (act.id === progress.currentAct && !progress.completedEncounters.includes(encounter.id)) {
        return false;
      }
    }
  }
  return false;
}

/** Get total encounter count */
export function getTotalEncounters(): number {
  return ACTS.reduce((sum, act) => sum + act.encounters.length, 0);
}

const DIGICARD_TOKEN_RE = /^IM[12]-[A-Za-z0-9_.-]{4,}$/;

export const WAYSONG_TRANSITS = [
  'Footpath',
  'Ezo Horseback',
  'River Skiff',
  'Bamboo Wind-Kite',
  'Lantern Ox-Cart',
  'Ezo Wolf-Sled',
  'Karakuri Rickshaw',
  'Tengu Sky-Parasol',
  'Meiji Survey Steam-Coupe',
  'Ezo Timber Survey Omnibus',
  'Karakuri Express Mail-Cab',
] as const;

/** Canonical Fourth-Mile VoxelCamp biomes (`0..3`), matching `voxelcamp-web/crates/vc-core/src/codec.rs`. */
export const VOXELCAMP_BIOMES = [
  'Archive Conservatory',
  'Signal Foundry',
  'Optics & Flow Atelier',
  'Polymath Citadel',
] as const;

export type VoxelCampBiome = (typeof VOXELCAMP_BIOMES)[number];

/** Canonical 16 VoxelCamp material kinds (`0..15`), matching `vc-core` `MaterialKind`. */
export const VOXELCAMP_MATERIAL_NAMES = [
  'Air',
  'Basalt',
  'Timber',
  'Brass',
  'SpringDamper',
  'PayloadBlock',
  'CopperWire',
  'ClockSource',
  'NandGate',
  'XorLatch',
  'SensorGoal',
  'BioMembrane',
  'BandpassFilter',
  'LaserSource',
  'MirrorPrism',
  'ThermoDynamo',
] as const;

export type VoxelCampMaterialName = (typeof VOXELCAMP_MATERIAL_NAMES)[number];

export interface VoxelCampVc1Op {
  x: number;
  y: number;
  z: number;
  kind: number;
  materialName: VoxelCampMaterialName;
  orientation: number;
}

export interface VoxelCampMaterialSpec {
  kind: number;
  name: VoxelCampMaterialName;
  hex: string;
  diffuseRgb: readonly [number, number, number];
  emissiveRgb: readonly [number, number, number];
  metalness: number;
  roughness: number;
}

const VC1_MATERIAL_PALETTE: ReadonlyArray<{
  hex: string;
  rgb: readonly [number, number, number];
  emissiveScale: number;
  metalness: number;
  roughness: number;
}> = [
  { hex: '#94a3b8', rgb: [0.58, 0.64, 0.72], emissiveScale: 0.08, metalness: 0.1, roughness: 0.8 }, // 0 Air
  { hex: '#64748b', rgb: [0.39, 0.45, 0.55], emissiveScale: 0.14, metalness: 0.25, roughness: 0.78 }, // 1 Basalt
  { hex: '#eab308', rgb: [0.92, 0.7, 0.03], emissiveScale: 0.18, metalness: 0.15, roughness: 0.62 }, // 2 Timber
  { hex: '#f5c451', rgb: [0.96, 0.77, 0.32], emissiveScale: 0.26, metalness: 0.82, roughness: 0.28 }, // 3 Brass
  { hex: '#34d399', rgb: [0.2, 0.83, 0.6], emissiveScale: 0.3, metalness: 0.35, roughness: 0.42 }, // 4 SpringDamper
  { hex: '#fb7185', rgb: [0.98, 0.44, 0.52], emissiveScale: 0.28, metalness: 0.4, roughness: 0.45 }, // 5 PayloadBlock
  { hex: '#fb923c', rgb: [0.98, 0.57, 0.24], emissiveScale: 0.3, metalness: 0.72, roughness: 0.32 }, // 6 CopperWire
  { hex: '#38bdf8', rgb: [0.22, 0.74, 0.97], emissiveScale: 0.46, metalness: 0.3, roughness: 0.25 }, // 7 ClockSource
  { hex: '#a78bfa', rgb: [0.65, 0.55, 0.98], emissiveScale: 0.42, metalness: 0.35, roughness: 0.3 }, // 8 NandGate
  { hex: '#c084fc', rgb: [0.75, 0.52, 0.99], emissiveScale: 0.42, metalness: 0.35, roughness: 0.3 }, // 9 XorLatch
  { hex: '#2dd4bf', rgb: [0.18, 0.83, 0.75], emissiveScale: 0.45, metalness: 0.28, roughness: 0.28 }, // 10 SensorGoal
  { hex: '#4ade80', rgb: [0.29, 0.87, 0.5], emissiveScale: 0.38, metalness: 0.18, roughness: 0.38 }, // 11 BioMembrane
  { hex: '#60a5fa', rgb: [0.38, 0.65, 0.98], emissiveScale: 0.44, metalness: 0.32, roughness: 0.28 }, // 12 BandpassFilter
  { hex: '#f472b6', rgb: [0.96, 0.45, 0.71], emissiveScale: 0.52, metalness: 0.25, roughness: 0.2 }, // 13 LaserSource
  { hex: '#e0f2fe', rgb: [0.88, 0.95, 1.0], emissiveScale: 0.48, metalness: 0.15, roughness: 0.12 }, // 14 MirrorPrism
  { hex: '#fbbf24', rgb: [0.98, 0.75, 0.14], emissiveScale: 0.48, metalness: 0.68, roughness: 0.24 }, // 15 ThermoDynamo
];

/** Return canonical PBR / StandardMaterial RGB & emissive specification for a `VC1` `MaterialKind` (`0..15`). */
export function getVc1MaterialSpec(kind: number): VoxelCampMaterialSpec {
  const idx = Number.isFinite(kind) ? Math.max(0, Math.min(15, Math.trunc(kind))) : 0;
  const entry = VC1_MATERIAL_PALETTE[idx];
  const [r, g, b] = entry.rgb;
  const s = entry.emissiveScale;
  return {
    kind: idx,
    name: VOXELCAMP_MATERIAL_NAMES[idx],
    hex: entry.hex,
    diffuseRgb: [r, g, b],
    emissiveRgb: [
      Math.round(r * s * 1000) / 1000,
      Math.round(g * s * 1000) / 1000,
      Math.round(b * s * 1000) / 1000,
    ],
    metalness: entry.metalness,
    roughness: entry.roughness,
  };
}

export type VoxelCampSovereignRank =
  | 'Sovereign Architect'
  | 'Meister Polymath'
  | 'Kruzhok Inventor'
  | 'Wayfarer Apprentice';

/** Canonical SDK test vector (`@inspiredmile/sdk` `CANONICAL_VCP01_TOKEN`). */
export const CANONICAL_VCP01_TOKEN =
  'VC1-AVYLMCAABgsLVkMABhBrwBJrYBRsgBZsYBhsgBpsYBxsYB5sYCBsYBBtYBJtYIQ';

/** Canonical `WB1-` 3D Collaborative Workbench test vectors (`voxelcamp-web/crates/vc-core/src/workbench.rs`). */
export const CANONICAL_WB1_PHENOL = 'WB1-AQkOUgqTCpQK0grVCxMLFA1VCOML';
export const CANONICAL_WB1_HALF_ADDER =
  'WB1-ARQEgQSCBIMEhASFBIYFQQVCBUMFRAVFBUYEiwaMBI0FSwdMBU0IlglWsA';

/** Canonical `SP1-` Cryo-Specimen test vector (`voxelcamp-web/crates/vc-core/src/specimens.rs`). */
export const CANONICAL_SP1_CRYO_TOKEN = 'SP1-AQMBA2QDAGQCAWMBCmQBzrU2pg';

/** Canonical 28-byte `MP1-` Peer Manuscript test vectors (`voxelcamp-web/crates/vc-core/src/manuscript.rs`). */
export const CANONICAL_MP1_WETLAB_TOKEN = 'MP1-AQ-5XGGtACfdBDgBEgAMBAYAQ1ZNSVJM40qyPw';
export const CANONICAL_MP1_NEURAL_TOKEN = 'MP1-ASdzvVye6iZwA9P_GAAQBggAQ1ZLUlVaT75V_A';

/** Canonical `DM1-` `4×4` Tabletop Diorama test vectors (`voxelcamp-web/crates/vc-core/src/diorama.rs`). */
export const CANONICAL_DM1_SHOWCASE_TOKEN =
  'DM1-AQAFADVNSUwAQ1ZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVEVIFdCMS1BUWtPVWdxVENwUUswZ3JWQ3hNTEZBMVZDT01MCh9XUzEtQVJrZ0FHUU5YQUF3RENvb0hrNUJPbVE0S0VFPSpNUDEtQVEtNVhHR3RBQ2ZkQkRnQkVnQU1CQVlBUTFaTlNWSk00MHF5UHcvHlNQMS1BUU1CQTJRREFHUUNBV01CQ21RQnpyVTJwZ0kJxcc';
export const CANONICAL_DM1_KRUZHOK_TOKEN =
  'DM1-AQsEAEtSVVoAQ1ZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVETIFdCMS1BUWtPVWdxVENwUUswZ3JWQ3hNTEZBMVZDT01MLB5TUDEtQVFNQkEyUURBR1FDQVdNQkNtUUJ6clUycGc_Kk1QMS1BU2R6dlZ5ZTZpWndBOVBfR0FBUUJnZ0FRMVpMVWxWYVQ3NVZfQXeek3A';

export const DM1_BOARD_THEMES = [
  'ObsidianBrass',
  'MeijiLacquer',
  'KruzhokBasalt',
  'AlabasterSanctum',
] as const;
export type Dm1BoardThemeName = (typeof DM1_BOARD_THEMES)[number];

export const DM1_LIGHTING_MODES = [
  'GallerySpot',
  'LanternWarm',
  'WaysongAmber',
  'KruzhokCyan',
] as const;
export type Dm1LightingModeName = (typeof DM1_LIGHTING_MODES)[number];

export type Dm1ChildProtocol = 'VC1' | 'WB1' | 'WS1' | 'SP1' | 'MP1' | 'IM1' | 'CF';

/** Canonical `PV1-` 5-Mile Sovereign Passport Reliquary test vectors (`voxelcamp-web/crates/vc-core/src/passport.rs`). */
export const CANONICAL_PV1_PASSPORT_TOKEN =
  'PV1-AT9QH-CqFQCA08gBVk9ZRwBCAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05UQEfAFdTMS1BUmtnQUdRTlhBQXdEQ29vSGs1Qk9tUTRLRUUCQwBWQzEtQVZZTE1DQUFCZ3NMVmtNQUJoQnJ3QkpyWUJSc2dCWnNZQmhzZ0Jwc1lCeHNZQjVzWUNCc1lCQnRZQkp0WUlRAyAAV0IxLUFRa09VZ3FUQ3BRSzBnclZDeE1MRkExVkNPTUwEHgBTUDEtQVFNQkEyUURBR1FDQVdNQkNtUUJ6clUycGcFKgBNUDEtQVEtNVhHR3RBQ2ZkQkRnQkVnQU1CQVlBUTFaTlNWSk00MHF5UHdNlWu-';
export const CANONICAL_PV1_GRAND_FOLIO_TOKEN =
  'PV1-AX9SH5A6HACA08gBS1JVWgBCAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05UQEfAFdTMS1BUmtnQUdRTlhBQXdEQ29vSGs1Qk9tUTRLRUUCQwBWQzEtQVZZTE1DQUFCZ3NMVmtNQUJoQnJ3QkpyWUJSc2dCWnNZQmhzZ0Jwc1lCeHNZQjVzWUNCc1lCQnRZQkp0WUlRAyAAV0IxLUFRa09VZ3FUQ3BRSzBnclZDeE1MRkExVkNPTUwEHgBTUDEtQVFNQkEyUURBR1FDQVdNQkNtUUJ6clUycGcFKgBNUDEtQVEtNVhHR3RBQ2ZkQkRnQkVnQU1CQVlBUTFaTlNWSk00MHF5UHcGLwFETTEtQVFBRkFEVk5TVXdBUTFaRE1TMUJWbGxNVFVOQlFVSm5jMHhXYTAxQlFtaENjbmRDU25KWlFsSnpaMEphYzFsQ2FITm5RbkJ6V1VKNGMxbENOWE5aUTBKeldVSkNkRmxDU25SWlNWRVZJRmRDTVMxQlVXdFBWV2R4VkVOd1VVc3daM0pXUTNoTlRFWkJNVlpEVDAxTUNoOVhVekV0UVZKclowRkhVVTVZUVVGM1JFTnZiMGhyTlVKUGJWRTBTMFZGUFNwTlVERXRRVkV0TlZoSFIzUkJRMlprUWtSblFrVm5RVTFDUVZsQlVURmFUbE5XU2swME1IRjVVSGN2SGxOUU1TMUJVVTFDUVRKUlJFRkhVVU5CVjAxQ1EyMVJRbnB5VlRKd1owa0p4Y2PTZUWS';

export const PV1_SLOT_SPECS = [
  { slotId: 0, code: 'IM', label: 'Sovereign DigiCard', hex: '#E8B420' },
  { slotId: 1, code: 'WS1', label: 'Waysong Vinyl LP', hex: '#D9A441' },
  { slotId: 2, code: 'VC1', label: 'VoxelCamp Blueprint', hex: '#0EA5E9' },
  { slotId: 3, code: 'WB1', label: 'Collaborative Workbench', hex: '#2EC7F5' },
  { slotId: 4, code: 'SP1', label: 'Cryo-Specimen Caddy', hex: '#1FEBF9' },
  { slotId: 5, code: 'MP1', label: 'Peer Manuscript Codex', hex: '#C25CFF' },
  { slotId: 6, code: 'DM1', label: '4×4 Tabletop Diorama', hex: '#34D399' },
] as const;

export type Pv1SlotCode = (typeof PV1_SLOT_SPECS)[number]['code'];

export const PV1_PASSPORT_THEMES = [
  'SovereignObsidian',
  'MeijiVellum',
  'KruzhokCobalt',
  'AlabasterReliquary',
] as const;

/** Canonical `PV2-` Multi-Player Guild Convoy Charter test vectors. */
export const CANONICAL_PV2_CONVOY_COMPACT_TOKEN =
  'PV2-AQMAH3DOIABk0cgBVkcwMRYSJiABS0FUT0IASU0xLUppRFBCSkRodUFFQUFBRUFCd0FBQUFJR0JRQURBQUlBQ1FBQkFOQTVBQUNzQUFBQW1rc2NmVE9BN3hKLTlRHJkI5PBbfv1WU09SQR8AV1MxLUFSa2dBR1FOWEFBd0RDb29IazVCT21RNEtFRW_SURGT3_o4-E1JUkFDAFZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVFnYkDbhEpJNNu0NPfX80Tq3w8ucg';
export const CANONICAL_PV2_GUILD_CHARTER_TOKEN =
  'PV2-AZQBHwBcRACg0cgBS1JaS0taUksAVk9ZR5wBUFYxLUFUOVFILUNxRlFDQTA4Z0JWazlaUndCQ0FFbE5NUzFLYVVSUVFrcEVhSFZCUlVGQlFVVkJRbmRCUVVGQlNVZENVVUZFUVVGSlFVTlJRVUpCVGtFMVFVRkRjMEZCUVVGdGEzTmpabFJQUVRkNFNpMDVVUUVmQUZkVE1TMUJVbXRuUVVkUlRsaEJRWGRFUTI5dlNHczFRazl0VVRSTFJVVUNRd0JXUXpFdFFWWlpURTFEUVVGQ1ozTk1WbXROUVVKb1FuSjNRa3B5V1VKU2MyZENXbk5aUW1oelowSndjMWxDZUhOWlFqVnpXVU5DYzFsQ1FuUlpRa3AwV1VsUkF5QUFWMEl4TFVGUmEwOVZaM0ZVUTNCUlN6Qm5jbFpEZUUxTVJrRXhWa05QVFV3RUhnQlRVREV0UVZGTlFrRXlVVVJCUjFGRFFWZE5Ra050VVVKNmNsVXljR2NGS2dCTlVERXRRVkV0TlZoSFIzUkJRMlprUWtSblFrVm5RVTFDUVZsQlVURmFUbE5XU2swME1IRjVVSGRObFd1LfoxNVATmPnN1UNIRU0gAFdCMS1BUWtPVWdxVENwUUswZ3JWQ3hNTEZBMVZDT01MuK_QvSLK9Nx-Q1JZTx4AU1AxLUFRTUJBMlFEQUdRQ0FXTUJDbVFCenJVMnBnDoifux90hLevTUlSTCoATVAxLUFRLTVYR0d0QUNmZEJEZ0JFZ0FNQkFZQVExWk5TVkpNNDBxeVB3guj8wpVsoYgvAURNMS1BUUFGQURWTlNVd0FRMVpETVMxQlZsbE1UVU5CUVVKbmMweFdhMDFCUW1oQ2NuZENTbkpaUWxKelowSmFjMWxDYUhOblFuQnpXVUo0YzFsQ05YTlpRMEp6V1VKQ2RGbENTblJaU1ZFVklGZENNUzFCVVd0UFZXZHhWRU53VVVzd1ozSldRM2hOVEVaQk1WWkRUMDFNQ2g5WFV6RXRRVkpyWjBGSFVVNVlRVUYzUkVOdmIwaHJOVUpQYlZFMFMwVkZQU3BOVURFdFFWRXROVmhIUjNSQlEyWmtRa1JuUWtWblFVMUNRVmxCVVRGYVRsTldTazAwTUhGNVVIY3ZIbE5RTVMxQlVVMUNRVEpSUkVGSFVVTkJWMDFDUTIxUlFucHlWVEp3WjBrSnhjY5-l-6u7vYgqirFsFA';

export const PV2_FORMATIONS = [
  'Vanguard Wedge',
  'Kruzhok Diamond',
  'Citadelle Phalanx',
  'Northern Lantern Line',
] as const;
export type Pv2FormationName = (typeof PV2_FORMATIONS)[number];

export const PV2_GUILD_THEMES = [
  'SovereignGold',
  'KruzhokCobalt',
  'CitadelleEmerald',
  'MeijiCrimson',
] as const;
export type Pv2GuildThemeName = (typeof PV2_GUILD_THEMES)[number];

export const PV2_MEMBER_ROLES = [
  'Captain',
  'Navigator',
  'Chronicler',
  'Artificer',
] as const;
export type Pv2MemberRoleName = (typeof PV2_MEMBER_ROLES)[number];

export type Pv2MemberProtocol =
  | 'PV1'
  | 'DM1'
  | 'MP1'
  | 'SP1'
  | 'WB1'
  | 'VC1'
  | 'WS1'
  | 'IM1'
  | 'IM2';

/** Canonical `TR1-` Deterministic Tournament & Guild Regatta Bracket test vectors. */
export const CANONICAL_TR1_FINAL_FOUR_TOKEN =
  'TR1-AQQAH4AxFwAY0sgBQ0Y0NDQ0RkNqBioAAUtBVE9ABkIASU0xLUppRFBCSkRodUFFQUFBRUFCd0FBQUFJR0JRQURBQUlBQ1FBQkFOQTVBQUNzQUFBQW1rc2NmVE9BN3hKLTlRFlNPUkEsBh8AV1MxLUFSa2dBR1FOWEFBd0RDb29IazVCT21RNEtFRThNSVJBHQZDAFZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVEvQ0hFTQQGIABXQjEtQVFrT1VncVRDcFFLMGdyVkN4TUxGQTFWQ09NTAADMRLUoQEQoGgGAAECI5ajwgIQ4AQHAAACMhiq8QMQAMQJAEAnjcyFFYYiNcDGpQ';
export const CANONICAL_TR1_GRAND_REGATTA_TOKEN =
  'TR1-AXgAH-BnNQBU0sgBUkcwODgwR1LcBjgAAFZHMDGkBkYBUFYyLUFRTUFIM0RPSUFCazBjZ0JWa2N3TVJZU0ppQUJTMEZVVDBJQVNVMHhMVXBwUkZCQ1NrUm9kVUZGUVVGQlJVRkNkMEZCUVVGSlIwSlJRVVJCUVVsQlExRkJRa0ZPUVRWQlFVTnpRVUZCUVcxcmMyTm1WRTlCTjNoS0xUbFJISmtJNVBCYmZ2MVdVMDlTUVI4QVYxTXhMVUZTYTJkQlIxRk9XRUZCZDBSRGIyOUlhelZDVDIxUk5FdEZSV19TVVJHVDNfbzQtRTFKVWtGREFGWkRNUzFCVmxsTVRVTkJRVUpuYzB4V2EwMUJRbWhDY25kQ1NuSlpRbEp6WjBKYWMxbENhSE5uUW5CeldVSjRjMWxDTlhOWlEwSnpXVUpDZEZsQ1NuUlpTVkZuWWtEYmhFcEpOTnUwTlBmWDgwVHEzdzh1Y2cDVk9ZR5UGnAFQVjEtQVQ5UUgtQ3FGUUNBMDhnQlZrOVpSd0JDQUVsTk1TMUthVVJRUWtwRWFIVkJSVUZCUVVWQlFuZEJRVUZCU1VkQ1VVRkVRVUZKUVVOUlFVSkJUa0UxUVVGRGMwRkJRVUZ0YTNOalpsUlBRVGQ0U2kwNVVRRWZBRmRUTVMxQlVtdG5RVWRSVGxoQlFYZEVRMjl2U0dzMVFrOXRVVFJMUlVVQ1F3QldRekV0UVZaWlRFMURRVUZDWjNOTVZtdE5RVUpvUW5KM1FrcHlXVUpTYzJkQ1duTlpRbWh6WjBKd2MxbENlSE5aUWpWeldVTkNjMWxDUW5SWlFrcDBXVWxSQXlBQVYwSXhMVUZSYTA5VlozRlVRM0JSU3pCbmNsWkRlRTFNUmtFeFZrTlBUVXdFSGdCVFVERXRRVkZOUWtFeVVVUkJSMUZEUVZkTlFrTnRVVUo2Y2xVeWNHY0ZLZ0JOVURFdFFWRXROVmhIUjNSQlEyWmtRa1JuUWtWblFVMUNRVmxCVVRGYVRsTldTazAwTUhGNVVIZE5sV3UtL01JUkx8BioATVAxLUFRLTVYR0d0QUNmZEJEZ0JFZ0FNQkFZQVExWk5TVkpNNDBxeVB3PkNSWU9oBh4AU1AxLUFRTUJBMlFEQUdRQ0FXTUJDbVFCenJVMnBnAUtBVE9PBkIASU0xLUppRFBCSkRodUFFQUFBRUFCd0FBQUFJR0JRQURBQUlBQ1FBQkFOQTVBQUNzQUFBQW1rc2NmVE9BN3hKLTlRFlNPUkE7Bh8AV1MxLUFSa2dBR1FOWEFBd0RDb29IazVCT21RNEtFRThNSVJBJwZDAFZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVEVQ0hFTQ4GIABXQjEtQVFrT1VncVRDcFFLMGdyVkN4TUxGQTFWQ09NTAAHMA4HAAEgYMwFAAMEI5UEAwIgwLYGAAEGMRAGAQMgkEEGAAIFMhMFAgQg0N0GAAAEMRIEAAUgQO8HAAECMhQCAQYggIsIAAABMhgBAAcgoEoLAH-T57XJS37pAYlKfg';

export const TR1_FORMATS = [
  'Single-Elimination Duel',
  'Waysong Northern Regatta',
  'Kruzhok Makers Olympiad',
  'Five-Mile Pentathlon',
] as const;
export type Tr1FormatName = (typeof TR1_FORMATS)[number];

export const TR1_TROPHY_THEMES = [
  'Aureate Sovereign Chalice',
  'Kruzhok Sapphire Obelisk',
  'Arden Laurel Amphora',
  'Ezo Jade Lantern Cup',
] as const;
export type Tr1TrophyThemeName = (typeof TR1_TROPHY_THEMES)[number];

export type Tr1EntrantProtocol =
  | 'PV2'
  | 'PV1'
  | 'IM1'
  | 'IM2'
  | 'WS1'
  | 'VC1'
  | 'WB1'
  | 'SP1'
  | 'MP1';

/** Canonical `RP1-` Bit-Exact Match & Verse Duel Replay Cartridge test vectors. */
export const CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN =
  'RP1-AQJ4H6rxAxAAxAkAWaIhAsphqj9DRjQ0kNLIAdACDAAOAAIDAUtBVE9CAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05URZTT1JBHwBXUzEtQVJrZ0FHUU5YQUF3RENvb0hrNUJPbVE0S0VFPAAIBC0BGIA3BIAgKAIoADIDSghBA4BEMgUwEEsABAg8BIQgUAZ4AEYCKIBGB2oAGT32lbYAtr4ij7Oj';
export const CANONICAL_RP1_PENTATHLON_REEL_TOKEN =
  'RP1-AWJ4XwEAByAAiBMAAdNV6BKQxHtSRzA4zNLIAaAFCAC8AAUFOE1JUkFDAFZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVEvTUlSTCoATVAxLUFRLTVYR0d0QUNmZEJEZ0JFZ0FNQkFZQVExWk5TVkpNNDBxeVB3tAAJCbQCKSm0A0lJtAUxMbQEhIS0BmlptAIqKrQHeXmPWk_CLCkzWJYFmNc';

/** Canonical `CFS1-` Zero-Server Air-Gap WebRTC Peer-to-Peer Signal test vector. */
export const CANONICAL_CFS1_OFFER_TOKEN =
  'CFS1-AQAIGjFTRkOq8QMQS0FUT4gTa2F0bzc3aW1zb3ZlcmVpZ25BaXJHYXBLZXkyMDI2UDJQIaoRuyLMM91E7lX_ZneImQASNFZ4mrze8BEiM0RVZneIAcCoBBUx1AAB_kMatw';

export const RP1_MILE_DOMAINS = [
  'Chess Fighter 120Hz Duel',
  'Waysong Northern Time-Trial',
  'VoxelCamp Contraption Run',
  'Sonnet Man Iambic Verse Duel',
  'Five-Mile Pentathlon Relay',
] as const;
export type Rp1MileDomainName = (typeof RP1_MILE_DOMAINS)[number];

export const RP1_SHELL_THEMES = [
  'Obsidian & Gold Brass Cartridge',
  'Kruzhok Translucent Cyan Shell',
  'Arden Crimson Velvet Zoetrope',
  'Ezo Forest Verdigris Reel',
] as const;
export type Rp1ShellThemeName = (typeof RP1_SHELL_THEMES)[number];

export type Rp1ActorProtocol =
  | 'TR1'
  | 'PV2'
  | 'PV1'
  | 'IM1'
  | 'IM2'
  | 'WS1'
  | 'VC1'
  | 'WB1'
  | 'SP1'
  | 'MP1';

export const CFS1_DTLS_SETUPS = ['actpass', 'active', 'passive', 'holdconn'] as const;
export type Cfs1DtlsSetup = (typeof CFS1_DTLS_SETUPS)[number];

export const CFS1_CANDIDATE_TYPES = ['host', 'srflx', 'prflx', 'relay'] as const;
export type Cfs1CandidateType = (typeof CFS1_CANDIDATE_TYPES)[number];

/** Canonical `AT1-` Sovereign Season Merkle Attestation test vectors (`ATST-01` & `ATST-02`). */
export const CANONICAL_AT1_DUEL_ATTESTATION_TOKEN =
  'AT1-AWABH1MxQ0ZLQVRPQAZqBg4AEACA1yUAWaIhAsphqj8I08gBAgBCAEAnjcyFFYYiGT32lbYAtr5JTTEtSmlEUEJKRGh1QUVBQUFFQUJ3QUFBQUlHQlFBREFBSUFDUUFCQU5BNUFBQ3NBQUFBbWtzY2ZUT0E3eEotOVGRnqnOrE-w8CAbMHYEIaCCjPrDUIMmWRsprtycbd2cnVm4z1aD56nXPZ0nGILHT_fns8gRywZQ2JG82wHmK-7b-R9Nmg';
export const CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN =
  'AT1-AWU4H1MxUkdNSVJBkAbIBhMAFAAAIE4AAdNV6BKQxHtE08gBBQAqAH-T57XJS37pj1pPwiwpM1hNUDEtQVEtNVhHR3RBQ2ZkQkRnQkVnQU1CQVlBUTFaTlNWSk00MHF5UHebvzx_Ghx8D7iPIcRIBCNi2e6b9hfyc8k2QS0aIgqfdoW10nh-9LxizFkXEmmA9AcJHQGu1QHz_080f0MJoeTS9OymzA';
export const CANONICAL_AT1_ATST01_TOKEN = CANONICAL_AT1_DUEL_ATTESTATION_TOKEN;
export const CANONICAL_AT1_ATST02_TOKEN = CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN;

export const AT1_ASTROLABE_THEMES = [
  'Aureate Brass Armillary',
  'Kruzhok Sapphire Astrolabe',
  'Arden Emerald Ecliptic',
  'Ezo Obsidian Celestial Globe',
] as const;
export type At1AstrolabeThemeName = (typeof AT1_ASTROLABE_THEMES)[number];

export const AT1_LAUREATE_RANKS = [
  'Sovereign Laureate',
  'Grand Pentathlete',
  'Kruzhok Polymath Fellow',
  'Arden Verse Master',
  'Chancellor Emeritus',
] as const;
export type At1LaureateRankName = (typeof AT1_LAUREATE_RANKS)[number];

/** Canonical `SB1-` Sovereign Season Bundle test vectors (`SBND-01` & `SBND-02`). */
export const CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN =
  'SB1-ASABH1NCMDFLQVRPqvEDEIDXJQBZoiECymGqP7zTyAFAAAQAAAFCAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05UQIWHwBXUzEtQVJrZ0FHUU5YQUF3RENvb0hrNUJPbVE0S0VFBi8qAE1QMS1BUS01WEdHdEFDZmRCRGdCRWdBTUJBWUFRMVpOU1ZKTTQwcXlQd-lSZhi-Jg83Ryg2OSk1ZVw07OeS';
export const CANONICAL_SB1_GRAND_ARCHIVE_TOKEN =
  'SB1-AVY4H1NCMDJNSVJBAQAHIID3cwAB01XoEpDEe_jTyAFgAA0AAAFCAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05UQIWHwBXUzEtQVJrZ0FHUU5YQUF3RENvb0hrNUJPbVE0S0VFAzhDAFZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVEKBJoBVFIxLUFRUUFINEF4RndBWTBzZ0JRMFkwTkRRMFJrTnFCaW9BQVV0QlZFOUFCa0lBU1UweExVcHBSRkJDU2tSb2RVRkZRVUZCUlVGQ2QwRkJRVUZKUjBKUlFVUkJRVWxCUTFGQlFrRk9RVFZCUVVOelFVRkJRVzFyYzJObVZFOUJOM2hLTFRsUkZsTlBVa0VzQmg4QVYxTXhMVUZTYTJkQlIxRk9XRUZCZDBSRGIyOUlhelZDVDIxUk5FdEZSVGhOU1ZKQkhRWkRBRlpETVMxQlZsbE1UVU5CUVVKbmMweFdhMDFCUW1oQ2NuZENTbkpaUWxKelowSmFjMWxDYUhOblFuQnpXVUo0YzFsQ05YTlpRMEp6V1VKQ2RGbENTblJaU1ZFdlEwaEZUUVFHSUFCWFFqRXRRVkZyVDFWbmNWUkRjRkZMTUdkeVZrTjRUVXhHUVRGV1EwOU5UQUFETVJMVW9RRVFvR2dHQUFFQ0k1YWp3Z0lRNEFRSEFBQUNNaGlxOFFNUUFNUUpBRUFuamN5RkZZWWlOY0RHcFELFRgBUlAxLUFRSjRINnJ4QXhBQXhBa0FXYUloQXNwaHFqOURSalEwa05MSUFkQUNEQUFPQUFJREFVdEJWRTlDQUVsTk1TMUthVVJRUWtwRWFIVkJSVUZCUVVWQlFuZEJRVUZCU1VkQ1VVRkVRVUZKUVVOUlFVSkJUa0UxUVVGRGMwRkJRVUZ0YTNOalpsUlBRVGQ0U2kwNVVSWlRUMUpCSHdCWFV6RXRRVkpyWjBGSFVVNVlRVUYzUkVOdmIwaHJOVUpQYlZFMFMwVkZQQUFJQkMwQkdJQTNCSUFnS0FJb0FESURTZ2hCQTRCRU1nVXdFRXNBQkFnOEJJUWdVQVo0QUVZQ0tJQkdCMm9BR1QzMmxiWUF0cjRpajdPag0pAgFBVDEtQVdBQkgxTXhRMFpMUVZSUFFBWnFCZzRBRUFDQTF5VUFXYUloQXNwaHFqOEkwOGdCQWdCQ0FFQW5qY3lGRllZaUdUMzJsYllBdHI1SlRURXRTbWxFVUVKS1JHaDFRVVZCUVVGRlFVSjNRVUZCUVVsSFFsRkJSRUZCU1VGRFVVRkNRVTVCTlVGQlEzTkJRVUZCYld0elkyWlVUMEUzZUVvdE9WR1JucW5PckUtdzhDQWJNSFlFSWFDQ2pQckRVSU1tV1JzcHJ0eWNiZDJjblZtNHoxYUQ1Nm5YUFowbkdJTEhUX2ZuczhnUnl3WlEySkc4MndIbUstN2ItUjlObWcrD74W1mu1Tj9tdFNwhYpgwU222g';
export const CANONICAL_SB1_SBND01_TOKEN = CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN;
export const CANONICAL_SB1_SBND02_TOKEN = CANONICAL_SB1_GRAND_ARCHIVE_TOKEN;

export const SB1_CHEST_THEMES = [
  'Gilded Brass & Obsidian Vault',
  'Kruzhok Sapphire Reliquary',
  'Arden Emerald & Gold Coffret',
  'Citadelle Alabaster Treasury',
] as const;
export type Sb1ChestThemeName = (typeof SB1_CHEST_THEMES)[number];

export const SB1_ARCHIVE_TIERS = [
  'Season Capsule',
  'Grand Archive Chest',
  'Chancellor Sovereign Vault',
  'Five-Mile Centenary Ark',
] as const;
export type Sb1ArchiveTierName = (typeof SB1_ARCHIVE_TIERS)[number];

export const SB1_PROTO_CODES = [
  'IM1',
  'IM2',
  'WS1',
  'VC1',
  'WB1',
  'SP1',
  'MP1',
  'DM1',
  'PV1',
  'PV2',
  'TR1',
  'RP1',
  'CFS1',
  'AT1',
] as const;
export type Sb1EntryProtocol = (typeof SB1_PROTO_CODES)[number];

/** Canonical 9 `MP1` Peer Manuscript lab categories (`0..=8`). */
export const MP1_CATEGORIES = [
  { id: 0, name: 'WetLab', hex: '#1FEBF9' },
  { id: 1, name: 'ImagingLab', hex: '#FAD138' },
  { id: 2, name: 'NeuralLab', hex: '#C25CFF' },
  { id: 3, name: 'SignalLab', hex: '#52A3FF' },
  { id: 4, name: 'EdgeComputing', hex: '#2EF59E' },
  { id: 5, name: 'ControlRoom', hex: '#FA703D' },
  { id: 6, name: 'TheoryLibrary', hex: '#8FC7FF' },
  { id: 7, name: 'GameStudio', hex: '#FA5CAD' },
  { id: 8, name: 'MakerLab', hex: '#EBAD57' },
] as const;

export type Mp1CategoryName = (typeof MP1_CATEGORIES)[number]['name'];

/** Canonical 4 `MP1` Kruzhok archival seasons (`0..=3`). */
export const MP1_SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export type Mp1SeasonName = (typeof MP1_SEASONS)[number];

export interface Mp1CategoryVisualSpec {
  id: number;
  name: Mp1CategoryName;
  hex: string;
  diffuseRgb: readonly [number, number, number];
  emissiveRgb: readonly [number, number, number];
}

/** Canonical 13 `SP1` Cryo-Specimen catalog entries (`0..=12`, matching `specimens.rs`). */
export const SP1_SPECIMEN_CATALOG = [
  { id: 0, code: 'SPEC-WET', label: 'Dean-Vortex Hydrogel Droplets', hex: '#1FEBF9' },
  { id: 1, code: 'SPEC-OPT', label: '488nm FITC Point-Spread Vial', hex: '#FAD138' },
  { id: 2, code: 'SPEC-SIG', label: 'Matched-Filter Spike Kernel', hex: '#52A3FF' },
  { id: 3, code: 'SPEC-NEU', label: 'Theta-Gamma Organoid Slice', hex: '#C25CFF' },
  { id: 4, code: 'SPEC-EDG', label: 'INT4 Systolic Accelerator Core', hex: '#2EF59E' },
  { id: 5, code: 'SPEC-CTL', label: 'Critically Damped LQR Module', hex: '#FA703D' },
  { id: 6, code: 'SPEC-MAK', label: 'Micro-Milled PDMS Bio-Chip', hex: '#EBAD57' },
  { id: 7, code: 'SPEC-THY', label: 'Variational Free-Energy Tensor', hex: '#8FC7FF' },
  { id: 8, code: 'SPEC-SIM', label: 'Symplectic Digital-Twin Seed', hex: '#FA5CAD' },
  { id: 9, code: 'FIELD-HYD', label: 'Sundial Meltwater & Dissolved-O₂ Sample', hex: '#14D6FF' },
  { id: 10, code: 'FIELD-BOT', label: 'Canopy Stomatal Chlorophyll Extract', hex: '#47FA6B' },
  { id: 11, code: 'FIELD-ATM', label: 'Boundary-Layer Lidar Aerosol Filter', hex: '#A3DBFF' },
  { id: 12, code: 'FIELD-GEO', label: 'Piezo-Quartz Geothermal Core Plug', hex: '#FF9E38' },
] as const;

export type Sp1SpecimenCode = (typeof SP1_SPECIMEN_CATALOG)[number]['code'];

export interface Sp1SpecimenVisualSpec {
  id: number;
  code: Sp1SpecimenCode;
  label: string;
  hex: string;
  diffuseRgb: readonly [number, number, number];
  emissiveRgb: readonly [number, number, number];
}

function hexToRgb01(hex: string): readonly [number, number, number] {
  const clean = hex.replace(/^#/, '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [
    Math.round(r * 1000) / 1000,
    Math.round(g * 1000) / 1000,
    Math.round(b * 1000) / 1000,
  ];
}

/** Return RGB / emissive color & metadata for a canonical `SP1` `SpecimenId` (`0..=12`). */
export function getSp1SpecimenSpec(id: number): Sp1SpecimenVisualSpec {
  const idx = Number.isFinite(id) ? Math.max(0, Math.min(12, Math.trunc(id))) : 0;
  const entry = SP1_SPECIMEN_CATALOG[idx];
  const [r, g, b] = hexToRgb01(entry.hex);
  return {
    id: entry.id,
    code: entry.code,
    label: entry.label,
    hex: entry.hex,
    diffuseRgb: [r, g, b],
    emissiveRgb: [
      Math.round(r * 0.52 * 1000) / 1000,
      Math.round(g * 0.52 * 1000) / 1000,
      Math.round(b * 0.52 * 1000) / 1000,
    ],
  };
}

export interface VoxelCampSp1Slot {
  specimenId: number;
  code: Sp1SpecimenCode;
  label: string;
  hex: string;
  purityPct: number;
  quantity: number;
}

export interface DecodedSp1 {
  version: 1;
  synthesizedMask: number;
  synthesizedCount: number;
  synthesizedIds: string[];
  hasMounted: boolean;
  mounted: {
    specimenId: number;
    code: Sp1SpecimenCode;
    label: string;
    hex: string;
    purityPct: number;
  } | null;
  slotCount: number;
  slots: VoxelCampSp1Slot[];
  totalVials: number;
  catalogId: string;
  crc32: number;
}

export type VoxelCampSp1Summary = DecodedSp1 & { token: string };

/** Return RGB / emissive color & metadata for a canonical `MP1` `categoryIdx` (`0..=8`). */
export function getMp1CategorySpec(categoryIdx: number): Mp1CategoryVisualSpec {
  const idx = Number.isFinite(categoryIdx) ? Math.max(0, Math.min(8, Math.trunc(categoryIdx))) : 0;
  const entry = MP1_CATEGORIES[idx];
  const [r, g, b] = hexToRgb01(entry.hex);
  return {
    id: entry.id,
    name: entry.name,
    hex: entry.hex,
    diffuseRgb: [r, g, b],
    emissiveRgb: [
      Math.round(r * 0.54 * 1000) / 1000,
      Math.round(g * 0.54 * 1000) / 1000,
      Math.round(b * 0.54 * 1000) / 1000,
    ],
  };
}

export interface DecodedMp1 {
  version: 1;
  categoryIdx: number;
  categoryName: Mp1CategoryName;
  categoryHex: string;
  seasonIdx: number;
  seasonName: Mp1SeasonName;
  peerReproduced: boolean;
  vivaVerified: boolean;
  synthesizedMask: number;
  synthesizedCount: number;
  synthesizedIds: string[];
  primarySpecimenId: number;
  primarySpecimenCode: Sp1SpecimenCode | null;
  actuatorU8: readonly [number, number, number];
  rSquaredBp: number;
  rSquared: number;
  slopeMilli: number;
  interceptCenti: number;
  rmseMilli: number;
  nTrials: number;
  peerCohorts: number;
  vc1Seed: number;
  authorTag: string;
  catalogId: string;
  crc32: number;
}

export type VoxelCampMp1Summary = DecodedMp1 & { token: string };

export interface Dm1SquareEntry {
  sqIdx: number;
  sq: string;
  fileIdx: number;
  rankIdx: number;
  rotIdx: 0 | 1 | 2 | 3;
  rotationDeg: 0 | 90 | 180 | 270;
  childProtocol: Dm1ChildProtocol;
  childToken: string;
  accentHex: string;
}

export interface DecodedDm1 {
  version: 1;
  flags: number;
  boardTheme: number;
  boardThemeName: Dm1BoardThemeName;
  lightingMode: number;
  lightingModeName: Dm1LightingModeName;
  occupiedCount: number;
  titleTag: string;
  cleanTitle: string;
  catalogId: string;
  squaresLabel: string;
  entries: Dm1SquareEntry[];
  crc32: number;
}

export type VoxelCampDm1Summary = DecodedDm1 & { token: string };

export interface Pv1SlotEntry {
  slotId: number;
  code: Pv1SlotCode;
  label: string;
  accentHex: string;
  childToken: string;
}

export interface DecodedPv1 {
  version: 1;
  slotMask: number;
  slotCount: number;
  stageFlags: number;
  journeyStage: number;
  passportTheme: number;
  passportThemeName: string;
  milesMask: number;
  milesCount: number;
  totalUj: number;
  totalJoules: number;
  issuedEpochMin: number;
  holderTag: string;
  cleanHolder: string;
  catalogId: string;
  slotsLabel: string;
  slots: Pv1SlotEntry[];
  crc32: number;
}

export type VoxelCampPv1Summary = DecodedPv1 & { token: string };

export interface Pv2MemberEntry {
  memberIdx: number;
  rolePose: number;
  roleId: 0 | 1 | 2 | 3;
  roleName: Pv2MemberRoleName;
  rotQuarter: 0 | 1 | 2 | 3;
  rotationDeg: 0 | 90 | 180 | 270;
  sqIdx: number;
  sq: string;
  fileIdx: number;
  rankIdx: number;
  callsign: string;
  cleanCallsign: string;
  memberProtocol: Pv2MemberProtocol;
  memberToken: string;
  accentHex: string;
  witnessSealHex: string;
}

export interface DecodedPv2 {
  version: 1;
  mcFlags: number;
  hasDm1: boolean;
  formationId: 0 | 1 | 2 | 3;
  formationName: Pv2FormationName;
  memberCount: number;
  guildTheme: 0 | 1 | 2 | 3;
  guildThemeName: Pv2GuildThemeName;
  milesUnionMask: number;
  milesCount: number;
  totalConvoyUj: number;
  totalConvoyJoules: number;
  charterEpochMin: number;
  guildTag: string;
  cleanGuild: string;
  charterNonce: number;
  catalogId: string;
  squaresLabel: string;
  callsignsLabel: string;
  members: Pv2MemberEntry[];
  dm1Token: string | null;
  dm1: DecodedDm1 | null;
  charterHash: string;
  crc32: number;
  hasCosigs: boolean;
  cosigCount: number;
}

export type VoxelCampPv2Summary = DecodedPv2 & { token: string };

export interface Tr1EntrantEntry {
  seedIdx: number;
  sqRot: number;
  rotQuarter: 0 | 1 | 2 | 3;
  rotationDeg: 0 | 90 | 180 | 270;
  sqIdx: number;
  sq: string;
  fileIdx: number;
  rankIdx: number;
  callsign: string;
  cleanCallsign: string;
  seedElo: number;
  entrantProtocol: Tr1EntrantProtocol;
  entrantToken: string;
  accentHex: string;
  isChampion: boolean;
}

export interface Tr1MatchEntry {
  matchIdx: number;
  roundIdx: number;
  slotA: number;
  slotB: number;
  scoreA: number;
  scoreB: number;
  winnerIsB: boolean;
  winnerSlot: number;
  eloSwing: number;
  matchSeed: number;
  boutUj: number;
}

export interface DecodedTr1 {
  version: 1;
  bracketFlags: number;
  trophyTheme: 0 | 1 | 2 | 3;
  trophyThemeName: Tr1TrophyThemeName;
  formatId: 0 | 1 | 2 | 3;
  formatName: Tr1FormatName;
  entrantCount: 4 | 8;
  matchCount: 3 | 7;
  championSeedIdx: number;
  championCallsign: string;
  milesMask: number;
  milesCount: number;
  totalBoutUj: number;
  totalBoutJoules: number;
  issuedEpochMin: number;
  tourneyTag: string;
  cleanTourney: string;
  masterSeed: number;
  championEloAfter: number;
  eloDeltaTotal: number;
  catalogId: string;
  squaresLabel: string;
  callsignsLabel: string;
  entrants: Tr1EntrantEntry[];
  matches: Tr1MatchEntry[];
  bracketHash: string;
  crc32: number;
  hasArbiterSig: boolean;
  displayName?: string | null;
}

export type VoxelCampTr1Summary = DecodedTr1 & { token: string };

export interface Rp1ActorEntry {
  actorIdx: number;
  sqRot: number;
  rotQuarter: 0 | 1 | 2 | 3;
  rotationDeg: 0 | 90 | 180 | 270;
  sqIdx: number;
  sq: string;
  fileIdx: number;
  rankIdx: number;
  callsign: string;
  cleanCallsign: string;
  actorProtocol: Rp1ActorProtocol;
  actorToken: string;
  accentHex: string;
  isWinner: boolean;
}

export interface Rp1RleEntry {
  rleIdx: number;
  holdFrames: number;
  eventCode: number;
  inputsMask: number;
}

export interface DecodedRp1 {
  version: 1;
  cartridgeFlags: number;
  shellTheme: 0 | 1 | 2 | 3;
  shellThemeName: Rp1ShellThemeName;
  mileDomain: 0 | 1 | 2 | 3 | 4;
  mileDomainName: Rp1MileDomainName;
  actorCount: 1 | 2;
  tickRateHz: 30 | 60 | 120;
  winnerAndMiles: number;
  winnerActor: 0 | 1 | 2;
  winnerCallsign: string;
  milesMask: number;
  milesCount: number;
  simSeed: number;
  totalUj: number;
  totalJoules: number;
  stateFingerprint: string;
  replayTag: string;
  cleanReplay: string;
  issuedEpochMin: number;
  totalFrames: number;
  durationSec: number;
  rleCount: number;
  peakComboOrSpeed: number;
  finalScorePacked: number;
  scoreA: number;
  scoreB: number;
  catalogId: string;
  squaresLabel: string;
  callsignsLabel: string;
  actors: Rp1ActorEntry[];
  rleStream: Rp1RleEntry[];
  replayHash: string;
  crc32: number;
  hasRefereeSig: boolean;
  displayName?: string | null;
}

export type VoxelCampRp1Summary = DecodedRp1 & { token: string };

export interface Cfs1IceCandidate {
  ip: string;
  port: number;
  candType: Cfs1CandidateType;
  component: number;
}

export interface DecodedCfs1Signal {
  version: 1;
  flags: number;
  dtlsSetup: Cfs1DtlsSetup;
  gameMode: number;
  isAnswer: boolean;
  sdpType: 'offer' | 'answer';
  ufragLen: number;
  pwdLen: number;
  sessionId: number;
  roomSeed: number;
  callsign: string;
  cleanCallsign: string;
  sctpPort: number;
  ufrag: string;
  pwd: string;
  dtlsSha256Hex: string;
  dtlsSdpFingerprint: string;
  candCount: number;
  candidates: Cfs1IceCandidate[];
  crc32: number;
}

export type Cfs1SignalSummary = DecodedCfs1Signal & { token: string };

export interface DecodedAt1 {
  version: 1;
  flags: number;
  astrolabeTheme: 0 | 1 | 2 | 3;
  astrolabeThemeName: At1AstrolabeThemeName;
  laureateRank: 0 | 1 | 2 | 3 | 4;
  laureateRankName: At1LaureateRankName;
  proofDepth: 1 | 2 | 3 | 4;
  squareRot: number;
  sqIdx: number;
  sq: string;
  fileIdx: number;
  rankIdx: number;
  rotQuarter: 0 | 1 | 2 | 3;
  rotationDeg: 0 | 90 | 180 | 270;
  milesMask: number;
  milesCount: number;
  seasonTag: string;
  cleanSeason: string;
  callsign: string;
  cleanCallsign: string;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  eloDeltaLabel: string;
  matchesWon: number;
  matchesPlayed: number;
  totalUj: number;
  totalJoules: number;
  stateFingerprint: string;
  issuedEpochMin: number;
  leafIndex: number;
  anchorTokenLen: number;
  anchorToken: string;
  anchorProtocol: string | null;
  tr1BracketDigestHex: string;
  rp1ReplayHashHex: string;
  leafHashHex: string;
  siblingHexes: string[];
  merkleRootHex: string;
  crc32: number;
  crc32Hex: string;
  catalogId: string;
  hasChancellorSeal: boolean;
  chancellorPubHex: string | null;
  displayName?: string | null;
}

export type VoxelCampAt1Summary = DecodedAt1 & { token: string };

export interface Sb1BundleEntry {
  entryIdx: number;
  protoCode: number;
  protocol: Sb1EntryProtocol;
  slotSquareRot: number;
  sqIdx: number;
  sq: string;
  fileIdx: number;
  rankIdx: number;
  rotQuarter: 0 | 1 | 2 | 3;
  rotationDeg: 0 | 90 | 180 | 270;
  tokenLen: number;
  entryToken: string;
  accentHex: string;
}

export interface DecodedSb1 {
  version: 1;
  flags: number;
  chestTheme: 0 | 1 | 2 | 3;
  chestThemeName: Sb1ChestThemeName;
  archiveTier: 0 | 1 | 2 | 3;
  archiveTierName: Sb1ArchiveTierName;
  entryCount: number;
  primarySquareRot: number;
  primarySqIdx: number;
  primarySq: string;
  primaryFileIdx: number;
  primaryRankIdx: number;
  primaryRotQuarter: 0 | 1 | 2 | 3;
  primaryRotationDeg: 0 | 90 | 180 | 270;
  milesMask: number;
  milesCount: number;
  bundleTag: string;
  cleanBundleTag: string;
  curatorCallsign: string;
  cleanCallsign: string;
  seasonSeed: number;
  totalUj: number;
  totalJoules: number;
  stateFingerprint: string;
  issuedEpochMin: number;
  fountainBlockBytes: number;
  kBlocks: number;
  entries: Sb1BundleEntry[];
  squaresLabel: string;
  protocolsLabel: string;
  bundleDigestHex: string;
  crc32: number;
  crc32Hex: string;
  catalogId: string;
  hasCuratorSeal: boolean;
  curatorPubHex: string | null;
  displayName?: string | null;
}

export type VoxelCampSb1Summary = DecodedSb1 & { token: string };

export interface Sbf1ParsedDroplet {
  valid: true;
  envelope: 'SBF1';
  protocol: 'SBF1';
  version: 1;
  rawFrameToken: string;
  byteLength: number;
  kBlocks: number;
  seq: number;
  isSystematic: boolean;
  degree: number;
  blockMask: number;
  blockMaskHex: string;
  blockIndices: readonly number[];
  totalLen: number;
  blockSize: number;
  transferId: number;
  transferIdHex: string;
  xorChunk: Uint8Array;
  crc32Hex: string;
}

export interface Sbf1EncodedFountainStream {
  valid: true;
  sb1Token: string;
  bundleTag: string;
  bundleDigestHex: string;
  totalLen: number;
  blockSize: number;
  kBlocks: number;
  repairFrames: number;
  totalFrames: number;
  transferId: number;
  transferIdHex: string;
  frames: readonly string[];
  droplets: readonly Sbf1ParsedDroplet[];
}

export interface Sbf1FountainDecodeResult {
  valid: boolean;
  complete: boolean;
  token: string;
  sb1Token: string;
  bundle: VoxelCampSb1Summary | null;
  decodedSb1: VoxelCampSb1Summary | null;
  kBlocks: number;
  rank: number;
  missingRank: number;
  blockSize: number;
  blockBytes: number;
  totalLen: number;
  transferId: number;
  transferIdHex: string;
  receivedFrames: number;
  usedFrames: number;
  redundantFrames: number;
  solvedBlocks: number;
  error: string | null;
}

/** Canonical `WB1` workbench element kinds (`1..=8`). */
export const VOXELCAMP_WB1_ELEMENTS = [
  'Empty',
  'MarbleVoxel',
  'CopperBus',
  'LogicGate',
  'PhotonBeacon',
  'CarbonAtom',
  'OxygenAtom',
  'NitrogenAtom',
  'SynapseSoma',
] as const;

export type VoxelCampWb1ElementName = Exclude<(typeof VOXELCAMP_WB1_ELEMENTS)[number], 'Empty'>;
export type VoxelCampWb1BondKind = 'covalent' | 'neural_axon' | 'circuit_trace';

export interface VoxelCampWb1Cell {
  x: number;
  y: number;
  z: number;
  kind: number;
  elementName: VoxelCampWb1ElementName;
}

export interface VoxelCampWb1Bond {
  fromIdx: number;
  toIdx: number;
  kind: VoxelCampWb1BondKind;
}

export interface DecodedWb1 {
  cellCount: number;
  cells: VoxelCampWb1Cell[];
  bonds: VoxelCampWb1Bond[];
  bondCount: number;
  catalogId: string;
  domainLabel: string;
}

export type VoxelCampWb1Summary = DecodedWb1 & { token: string };

export interface VoxelCampWb1ElementSpec {
  kind: number;
  name: VoxelCampWb1ElementName;
  hex: string;
  shape: 'sphere' | 'box';
  diffuseRgb: readonly [number, number, number];
  emissiveRgb: readonly [number, number, number];
  metalness: number;
  roughness: number;
}

const WB1_ELEMENT_PALETTE: Readonly<
  Record<
    number,
    {
      name: VoxelCampWb1ElementName;
      hex: string;
      shape: 'sphere' | 'box';
      rgb: readonly [number, number, number];
      emissiveScale: number;
      metalness: number;
      roughness: number;
    }
  >
> = {
  1: { name: 'MarbleVoxel', hex: '#dbd4c4', shape: 'box', rgb: [0.859, 0.831, 0.769], emissiveScale: 0.14, metalness: 0.1, roughness: 0.65 },
  2: { name: 'CopperBus', hex: '#eb8f3d', shape: 'box', rgb: [0.922, 0.561, 0.239], emissiveScale: 0.28, metalness: 0.78, roughness: 0.28 },
  3: { name: 'LogicGate', hex: '#2ec7f5', shape: 'box', rgb: [0.18, 0.78, 0.961], emissiveScale: 0.45, metalness: 0.38, roughness: 0.24 },
  4: { name: 'PhotonBeacon', hex: '#ffd64d', shape: 'box', rgb: [1.0, 0.839, 0.302], emissiveScale: 0.55, metalness: 0.35, roughness: 0.18 },
  5: { name: 'CarbonAtom', hex: '#3d4557', shape: 'sphere', rgb: [0.239, 0.271, 0.341], emissiveScale: 0.22, metalness: 0.25, roughness: 0.48 },
  6: { name: 'OxygenAtom', hex: '#f03d52', shape: 'sphere', rgb: [0.941, 0.239, 0.322], emissiveScale: 0.38, metalness: 0.2, roughness: 0.34 },
  7: { name: 'NitrogenAtom', hex: '#428afa', shape: 'sphere', rgb: [0.259, 0.541, 0.98], emissiveScale: 0.38, metalness: 0.2, roughness: 0.34 },
  8: { name: 'SynapseSoma', hex: '#c25cfa', shape: 'sphere', rgb: [0.761, 0.361, 0.98], emissiveScale: 0.48, metalness: 0.28, roughness: 0.26 },
};

/** Return canonical PBR / StandardMaterial RGB, emissive & primitive shape spec for a `WB1` element (`1..8`). */
export function getWb1ElementSpec(kind: number): VoxelCampWb1ElementSpec {
  const idx = Number.isFinite(kind) ? Math.max(1, Math.min(8, Math.trunc(kind))) : 1;
  const entry = WB1_ELEMENT_PALETTE[idx];
  const [r, g, b] = entry.rgb;
  const s = entry.emissiveScale;
  return {
    kind: idx,
    name: entry.name,
    hex: entry.hex,
    shape: entry.shape,
    diffuseRgb: [r, g, b],
    emissiveRgb: [
      Math.round(r * s * 1000) / 1000,
      Math.round(g * s * 1000) / 1000,
      Math.round(b * s * 1000) / 1000,
    ],
    metalness: entry.metalness,
    roughness: entry.roughness,
  };
}

export interface SovereignCardSummary {
  token: string;
  format:
    | 'IM1'
    | 'IM2'
    | 'WS1'
    | 'VC1'
    | 'WB1'
    | 'SP1'
    | 'MP1'
    | 'DM1'
    | 'PV1'
    | 'PV2'
    | 'TR1'
    | 'RP1'
    | 'AT1'
    | 'SB1';
  origin?: 'sonnetman' | 'chessfighter' | 'waysong' | 'voxelcamp';
  uid: string;
  elo: number;
  wins: number;
  losses: number;
  captures: number;
  promotions: number;
  verses: number;
  stage: number;
  rarity: string;
  hasChessFeats: boolean;
  hasWaysongFeats?: boolean;
  waysongTransit?: string;
  waysongMiles?: number;
  waysongScore?: number;
  hasVoxelCampFeats?: boolean;
  vcCatalogId?: string;
  vcBiome?: VoxelCampBiome;
  vcSovereignRank?: VoxelCampSovereignRank;
  vcMasteredCount?: number;
  vcVivaPassed?: boolean;
  vcShadowboxPassed?: boolean;
  vcJoulesUj?: number;
  vcLatencyTicks?: number;
  vcVoxelCount?: number;
  vcDesignSeed?: number;
  vcOps?: VoxelCampVc1Op[];
  wb1Cells?: VoxelCampWb1Cell[];
  wb1Bonds?: VoxelCampWb1Bond[];
  wb1BondCount?: number;
  sp1Summary?: VoxelCampSp1Summary;
  sp1MountedLabel?: string;
  mp1Summary?: VoxelCampMp1Summary;
  dm1Summary?: VoxelCampDm1Summary;
  pv1Summary?: VoxelCampPv1Summary;
  pv2Summary?: VoxelCampPv2Summary;
  tr1Summary?: VoxelCampTr1Summary;
  rp1Summary?: VoxelCampRp1Summary;
  at1Summary?: VoxelCampAt1Summary;
  sb1Summary?: VoxelCampSb1Summary;
  displayName?: string | null;
}

/**
 * Cross-Mile Return-Portal martial couplets for Acts 1..5 ("Iron Resonance").
 * Spoken by The Citadelle Chorus — never attributed to The Sonnet Man (Owner Decision D-04).
 */
export const IRON_RESONANCE_STANZAS: Record<number, { title: string; couplet: string }> = {
  1: {
    title: 'The Citadelle Chorus — Act I: Iron of Verona',
    couplet:
      "Where fair Verona's blades in sunlight gleam,\nHigh Citadelle's forged iron crowns your theme.",
  },
  2: {
    title: 'The Citadelle Chorus — Act II: Watch of the Chevalye',
    couplet:
      "On Elsinore's dark walls where phantoms pace,\nBold Chevalye in iron holds each space.",
  },
  3: {
    title: 'The Citadelle Chorus — Act III: Lantern of the Manbo',
    couplet:
      "Through Arden's moonlit boughs where spirits play,\nWise Manbo's iron drumbeat clears your way.",
  },
  4: {
    title: 'The Citadelle Chorus — Act IV: Tempest Ayibobo',
    couplet:
      "Though wild seas crash on Prospero's lone shore,\nCry Ayibobo: iron tames the roar!",
  },
  5: {
    title: 'The Citadelle Chorus — Act V: Crown of the Anperè',
    couplet:
      "Upon the Globe's great stage where empires fall,\nCrowned Anperè in iron answers all.",
  },
};

const DIGICARD_STORAGE_KEYS = [
  'im-digicard',
  'cf-digicard',
  'ws-digicard',
  'vc-digicard',
  'wb1-digicard',
  'sp1-digicard',
  'mp1-digicard',
  'dm1-digicard',
  'pv1-digicard',
  'pv2-digicard',
  'tr1-digicard',
  'rp1-digicard',
  'at1-digicard',
  'sb1-digicard',
  'digicard',
  'inspired-mile-digicard',
  'sovereign-card',
  'im2_token',
  'im1_token',
  'ws1_token',
  'vc1_token',
  'wb1_token',
  'sp1_token',
  'mp1_token',
  'dm1_token',
  'pv1_token',
  'pv2_token',
  'tr1_token',
  'rp1_token',
  'at1_token',
  'sb1_token',
] as const;

function decodeBase64UrlBytes(b64url: string): Uint8Array | null {
  if (!b64url || b64url.length % 4 === 1 || !/^[A-Za-z0-9_-]+$/.test(b64url)) return null;
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  try {
    if (typeof atob !== 'function' || typeof btoa !== 'function') return null;
    const bin = atob(padded);
    // Enforce canonical RFC 4648 base64url (reject non-zero trailing pad bits such as KEE -> KEF)
    const canonical = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (canonical !== b64url) return null;
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function decodeBase64UrlUtf8(b64url: string): string | null {
  const bytes = decodeBase64UrlBytes(b64url);
  if (!bytes) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function computeWs1Crc8(bytes: Uint8Array, endExclusive: number): number {
  let crc = 0x5a;
  for (let i = 0; i < endExclusive; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x80) !== 0 ? (((crc << 1) ^ 0x07) & 0xff) : ((crc << 1) & 0xff);
    }
  }
  return crc;
}

export interface DecodedWs1 {
  transitIdx: number;
  transitLabel: string;
  miles: number;
  milesX100: number;
  score: number;
  eventCount: number;
}

function decodeWs1Payload(token: string): DecodedWs1 | null {
  if (!token.startsWith('WS1-')) return null;
  const buf = decodeBase64UrlBytes(token.slice(4));
  if (!buf || buf.length < 8 || buf[0] !== 1) return null;
  const eventCount = (buf[2] >> 3) & 0x1f;
  if (buf.length !== 7 + eventCount * 3 + 1) return null;
  if (computeWs1Crc8(buf, buf.length - 1) !== buf[buf.length - 1]) return null;
  const transitIdx = ((buf[1] & 1) << 3) | (buf[2] & 0x07);
  const transitLabel = WAYSONG_TRANSITS[transitIdx] ?? WAYSONG_TRANSITS[0];
  const milesX100 = (buf[3] << 8) | buf[4];
  const miles = milesX100 / 100;
  const score = (buf[5] << 8) | buf[6];
  return { transitIdx, transitLabel, miles, milesX100, score, eventCount };
}

export interface DecodedVc1 {
  biomeIdx: number;
  biomeLabel: VoxelCampBiome;
  expeditionIdx: number;
  catalogId: string;
  visorIdx: number;
  opCount: number;
  masteryMask: number;
  masteredCount: number;
  vivaPassed: boolean;
  shadowboxPassed: boolean;
  sovereignRank: VoxelCampSovereignRank;
  joulesUj: number;
  latencyTicks: number;
  voxelCount: number;
  designSeed: number;
  ops: VoxelCampVc1Op[];
}

export type VoxelCampVc1Summary = DecodedVc1 & { token: string };

/**
 * Return the non-Air `VoxelCampVc1Op` blocks to materialize in 3D, or synthesize a
 * deterministic 7-block Kruzhok spire from `summary.designSeed` when `ops` has no non-Air blocks.
 */
export function getEffectiveVc1RenderOps(
  summary: Pick<DecodedVc1, 'ops' | 'designSeed'> | null | undefined,
): VoxelCampVc1Op[] {
  if (!summary) return [];
  const nonAir = (summary.ops ?? []).filter((op) => op.kind > 0 && op.kind <= 15);
  if (nonAir.length > 0) return nonAir;

  let state = (summary.designSeed >>> 0) || 0x56430001;
  const nextRand = (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };

  const primaryKind = 3 + (nextRand() % 13); // 3..15
  const accentKind = 7 + (nextRand() % 9); // 7..15 luminous
  const coords: ReadonlyArray< readonly [number, number, number, number] > = [
    [12, 0, 12, 1], // Basalt anchor core
    [11, 0, 12, 3], // Sovereign Brass west buttress
    [13, 0, 12, 3], // Sovereign Brass east buttress
    [12, 1, 12, primaryKind],
    [12, 1, 11 + (nextRand() & 1) * 2, primaryKind],
    [12, 2, 12, accentKind],
    [12, 3, 12, 14], // Crown prism apex
  ];

  return coords.map(([x, y, z, kind]) => ({
    x,
    y,
    z,
    kind,
    materialName: VOXELCAMP_MATERIAL_NAMES[kind] ?? 'Brass',
    orientation: nextRand() & 0x03,
  }));
}

function popcount16(v: number): number {
  let x = v & 0xffff;
  let count = 0;
  while (x !== 0) {
    x &= x - 1;
    count++;
  }
  return count;
}

function decodeVc1Payload(token: string): DecodedVc1 | null {
  if (!token.startsWith('VC1-')) return null;
  const buf = decodeBase64UrlBytes(token.slice(4));
  if (!buf || buf.length < 14 || buf[0] !== 0x01) return null;
  const opCount = buf[2] & 0x3f;
  if (opCount > 32 || buf.length !== 13 + opCount * 3 + 1) return null;
  if (computeWs1Crc8(buf, buf.length - 1) !== buf[buf.length - 1]) return null;

  const biomeIdx = (buf[1] >> 6) & 0x03;
  const biomeLabel = VOXELCAMP_BIOMES[biomeIdx] ?? VOXELCAMP_BIOMES[0];
  const expeditionIdx = Math.min(11, (buf[1] >> 2) & 0x0f);
  const catalogId = `VC-${String(expeditionIdx + 1).padStart(2, '0')}`;
  const visorIdx = (buf[1] & 0x03) | (((buf[2] >> 6) & 0x03) << 2);
  const masteryMask = (buf[3] << 8) | buf[4];
  const masteredCount = popcount16(masteryMask & 0x0fff);
  const vivaPassed = (masteryMask & (1 << 12)) !== 0;
  const shadowboxPassed = (masteryMask & (1 << 13)) !== 0;
  const sovereignRank: VoxelCampSovereignRank =
    masteredCount >= 10 && vivaPassed
      ? 'Sovereign Architect'
      : masteredCount >= 6 || (vivaPassed && shadowboxPassed)
        ? 'Meister Polymath'
        : masteredCount >= 3 || vivaPassed
          ? 'Kruzhok Inventor'
          : 'Wayfarer Apprentice';
  const joulesUj = ((buf[5] << 8) | buf[6]) * 10;
  const latencyTicks = buf[7];
  const voxelCount = buf[8];
  const designSeed = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(9, false) >>> 0;

  const ops: VoxelCampVc1Op[] = [];
  for (let i = 0; i < opCount; i++) {
    const base = 13 + i * 3;
    const packedXyz = (buf[base] << 8) | buf[base + 1];
    const x = (packedXyz >> 9) & 0x1f;
    const y = (packedXyz >> 5) & 0x0f;
    const z = packedXyz & 0x1f;
    if (x >= 24 || y >= 16 || z >= 24) return null;
    const kind = (buf[base + 2] >> 4) & 0x0f;
    const orientation = buf[base + 2] & 0x0f;
    ops.push({
      x,
      y,
      z,
      kind,
      materialName: VOXELCAMP_MATERIAL_NAMES[kind] ?? 'Air',
      orientation,
    });
  }

  return {
    biomeIdx,
    biomeLabel,
    expeditionIdx,
    catalogId,
    visorIdx,
    opCount,
    masteryMask,
    masteredCount,
    vivaPassed,
    shadowboxPassed,
    sovereignRank,
    joulesUj,
    latencyTicks,
    voxelCount,
    designSeed,
    ops,
  };
}

function decodeWb1Payload(token: string): DecodedWb1 | null {
  if (!token.startsWith('WB1-')) return null;
  const buf = decodeBase64UrlBytes(token.slice(4));
  if (!buf || buf.length < 3 || buf[0] !== 0x01) return null;
  const n = buf[1];
  if (n > 160 || buf.length !== 2 + n * 2 + 1) return null;
  if (computeWs1Crc8(buf, buf.length - 1) !== buf[buf.length - 1]) return null;

  const cells: VoxelCampWb1Cell[] = [];
  let hasAtoms = false;
  let hasSynapses = false;
  let hasCircuits = false;

  for (let idx = 0; idx < n; idx++) {
    const off = 2 + idx * 2;
    const packed = (buf[off] << 8) | buf[off + 1];
    if ((packed >> 13) !== 0) return null;
    const x = packed & 0x7;
    const y = (packed >> 3) & 0x7;
    if (y >= 6) return null;
    const z = (packed >> 6) & 0x7;
    const kind = (packed >> 9) & 0xf;
    if (kind < 1 || kind > 8) return null;
    if (kind >= 5 && kind <= 7) hasAtoms = true;
    else if (kind === 8) hasSynapses = true;
    else if (kind >= 2 && kind <= 4) hasCircuits = true;
    cells.push({
      x,
      y,
      z,
      kind,
      elementName: VOXELCAMP_WB1_ELEMENTS[kind] as VoxelCampWb1ElementName,
    });
  }

  const bonds: VoxelCampWb1Bond[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = cells[i].x - cells[j].x;
      const dy = cells[i].y - cells[j].y;
      const dz = cells[i].z - cells[j].z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const ki = cells[i].kind;
      const kj = cells[j].kind;
      if (ki >= 5 && ki <= 7 && kj >= 5 && kj <= 7 && d2 >= 1 && d2 <= 2) {
        bonds.push({ fromIdx: i, toIdx: j, kind: 'covalent' });
      } else if (ki === 8 && kj === 8 && d2 >= 1 && d2 <= 6) {
        bonds.push({ fromIdx: i, toIdx: j, kind: 'neural_axon' });
      } else if (ki >= 2 && ki <= 4 && kj >= 2 && kj <= 4 && d2 === 1) {
        bonds.push({ fromIdx: i, toIdx: j, kind: 'circuit_trace' });
      }
    }
  }

  const domainLabel = hasAtoms
    ? 'Molecular Workbench'
    : hasSynapses
      ? 'Neural Workbench'
      : hasCircuits
        ? 'Circuit Workbench'
        : 'Kruzhok Workbench';

  return {
    cellCount: n,
    cells,
    bonds,
    bondCount: bonds.length,
    catalogId: `WB-${String(n).padStart(2, '0')}`,
    domainLabel,
  };
}

let CRC32_TABLE: Uint32Array | null = null;
function getIeeeCrc32Table(): Uint32Array {
  if (CRC32_TABLE) return CRC32_TABLE;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : (c >>> 1) >>> 0;
    }
    table[i] = c;
  }
  CRC32_TABLE = table;
  return table;
}

function computeIeeeCrc32(bytes: Uint8Array, endExclusive: number): number {
  const table = getIeeeCrc32Table();
  let crc = 0xffffffff;
  for (let i = 0; i < endExclusive; i++) {
    crc = (table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function decodeSp1Payload(token: string): DecodedSp1 | null {
  if (!token.startsWith('SP1-')) return null;
  const buf = decodeBase64UrlBytes(token.slice(4));
  if (!buf || buf.length < 10 || buf.length > 28 || buf[0] !== 0x01) return null;

  const synthesizedMask = buf[1] & 0x0f;
  const hasMountedByte = buf[2];
  if (hasMountedByte !== 0 && hasMountedByte !== 1) return null;
  const hasMounted = hasMountedByte === 1;
  const mountedId = buf[3];
  const mountedPurity = buf[4];
  if (hasMounted) {
    if (mountedId > 12 || mountedPurity < 50 || mountedPurity > 100) return null;
  } else if (mountedId !== 0 || mountedPurity !== 0) {
    return null;
  }

  const slotCount = buf[5];
  if (slotCount > 6 || buf.length !== 10 + 3 * slotCount) return null;

  const crcOffset = 6 + 3 * slotCount;
  const expectedCrc32 = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const slots: VoxelCampSp1Slot[] = [];
  for (let i = 0; i < slotCount; i++) {
    const off = 6 + i * 3;
    const specId = buf[off];
    const purityPct = buf[off + 1];
    const quantity = buf[off + 2];
    if (specId > 12 || purityPct < 50 || purityPct > 100 || quantity < 1 || quantity > 5) {
      return null;
    }
    const spec = SP1_SPECIMEN_CATALOG[specId];
    slots.push({
      specimenId: spec.id,
      code: spec.code,
      label: spec.label,
      hex: spec.hex,
      purityPct,
      quantity,
    });
  }

  const synthesizedIds: string[] = [];
  for (let bit = 0; bit < 4; bit++) {
    if ((synthesizedMask & (1 << bit)) !== 0) {
      synthesizedIds.push(`SYN-0${bit + 1}`);
    }
  }

  const mountedSpec = hasMounted ? SP1_SPECIMEN_CATALOG[mountedId] : null;
  const mounted = mountedSpec
    ? {
        specimenId: mountedSpec.id,
        code: mountedSpec.code,
        label: mountedSpec.label,
        hex: mountedSpec.hex,
        purityPct: mountedPurity,
      }
    : null;

  return {
    version: 1,
    synthesizedMask,
    synthesizedCount: synthesizedIds.length,
    synthesizedIds,
    hasMounted,
    mounted,
    slotCount,
    slots,
    totalVials: (hasMounted ? 1 : 0) + slots.length,
    catalogId: mounted?.code ?? slots[0]?.code ?? 'SP1-CRYO',
    crc32: expectedCrc32,
  };
}

function decodeMp1Payload(token: string): DecodedMp1 | null {
  if (!token.startsWith('MP1-')) return null;
  const buf = decodeBase64UrlBytes(token.slice(4));
  if (!buf || buf.length !== 28 || buf[0] !== 0x01) return null;

  const b1 = buf[1];
  const categoryIdx = (b1 >> 4) & 0x0f;
  if (categoryIdx > 8) return null;
  const seasonIdx = (b1 >> 2) & 0x03;
  const peerReproduced = ((b1 >> 1) & 0x01) === 1;
  const vivaVerified = (b1 & 0x01) === 1;

  const b2 = buf[2];
  const synthesizedMask = (b2 >> 4) & 0x0f;
  const primarySpecimenId = b2 & 0x0f;

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const expectedCrc32 = dv.getUint32(24, true) >>> 0;
  if (computeIeeeCrc32(buf, 24) !== expectedCrc32) return null;

  const rSquaredBp = dv.getUint16(6, true);
  if (rSquaredBp > 10000) return null;
  const slopeMilli = dv.getInt16(8, true);
  const interceptCenti = dv.getInt16(10, true);
  const rmseMilli = dv.getUint16(12, true);
  const nTrials = buf[14];
  const peerCohorts = buf[15];
  const vc1Seed = dv.getUint32(16, true) >>> 0;

  let authorTag = '';
  for (let i = 20; i < 24; i++) {
    const ch = buf[i];
    const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
    if (!ok) return null;
    authorTag += String.fromCharCode(ch);
  }

  const synthesizedIds: string[] = [];
  for (let bit = 0; bit < 4; bit++) {
    if ((synthesizedMask & (1 << bit)) !== 0) {
      synthesizedIds.push(`SYN-0${bit + 1}`);
    }
  }

  const cat = MP1_CATEGORIES[categoryIdx];
  const primarySpec = primarySpecimenId <= 12 ? SP1_SPECIMEN_CATALOG[primarySpecimenId] : null;

  return {
    version: 1,
    categoryIdx,
    categoryName: cat.name,
    categoryHex: cat.hex,
    seasonIdx,
    seasonName: MP1_SEASONS[seasonIdx],
    peerReproduced,
    vivaVerified,
    synthesizedMask,
    synthesizedCount: synthesizedIds.length,
    synthesizedIds,
    primarySpecimenId,
    primarySpecimenCode: primarySpec ? primarySpec.code : null,
    actuatorU8: [buf[3], buf[4], buf[5]],
    rSquaredBp,
    rSquared: Math.round((rSquaredBp / 10000) * 10000) / 10000,
    slopeMilli,
    interceptCenti,
    rmseMilli,
    nTrials,
    peerCohorts,
    vc1Seed,
    authorTag,
    catalogId: `MP-${authorTag}`,
    crc32: expectedCrc32,
  };
}

function validateDm1ChildToken(child: string): { protocol: Dm1ChildProtocol; accentHex: string } | null {
  if (child.startsWith('VC1-')) {
    const vc = decodeVc1Payload(child);
    if (!vc) return null;
    return { protocol: 'VC1', accentHex: '#0EA5E9' };
  }
  if (child.startsWith('WB1-')) {
    const wb = decodeWb1Payload(child);
    if (!wb) return null;
    return { protocol: 'WB1', accentHex: '#2EC7F5' };
  }
  if (child.startsWith('WS1-')) {
    const ws = decodeWs1Payload(child);
    if (!ws) return null;
    return { protocol: 'WS1', accentHex: '#D9A441' };
  }
  if (child.startsWith('SP1-')) {
    const sp = decodeSp1Payload(child);
    if (!sp) return null;
    return { protocol: 'SP1', accentHex: sp.mounted?.hex ?? sp.slots[0]?.hex ?? '#1FEBF9' };
  }
  if (child.startsWith('MP1-')) {
    const mp = decodeMp1Payload(child);
    if (!mp) return null;
    return { protocol: 'MP1', accentHex: mp.categoryHex };
  }
  if (child.startsWith('IM1-')) {
    if (!DIGICARD_TOKEN_RE.test(child)) return null;
    return { protocol: 'IM1', accentHex: '#E8B420' };
  }
  if (/^CF:[01]:[0-5]$/.test(child)) {
    const team = child.charCodeAt(3) - 48;
    return { protocol: 'CF', accentHex: team === 0 ? '#34D399' : '#F87171' };
  }
  return null;
}

function decodeDm1Payload(token: string): DecodedDm1 | null {
  if (!token.startsWith('DM1-')) return null;
  const buf = decodeBase64UrlBytes(token.slice(4));
  if (!buf || buf.length < 12 || buf[0] !== 0x01) return null;

  const flags = buf[1];
  if ((flags & 0xf0) !== 0) return null;
  const boardTheme = (flags >> 2) & 0x03;
  const lightingMode = flags & 0x03;

  const occupiedCount = buf[2];
  const reserved = buf[3];
  if (occupiedCount > 16 || reserved !== 0) return null;

  let titleTag = '';
  for (let i = 4; i < 8; i++) {
    const ch = buf[i];
    const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
    if (!ok) return null;
    titleTag += String.fromCharCode(ch);
  }

  const crcOffset = buf.length - 4;
  const expectedCrc32 =
    new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const entries: Dm1SquareEntry[] = [];
  let off = 8;
  let prevSqIdx = -1;

  for (let idx = 0; idx < occupiedCount; idx++) {
    if (off + 2 > crcOffset) return null;
    const eb0 = buf[off];
    if ((eb0 & 0xc0) !== 0) return null;
    const rotIdx = ((eb0 >> 4) & 0x03) as 0 | 1 | 2 | 3;
    const sqIdx = eb0 & 0x0f;
    if (sqIdx <= prevSqIdx || sqIdx > 15) return null;
    prevSqIdx = sqIdx;

    const tokenLen = buf[off + 1];
    if (tokenLen < 4 || off + 2 + tokenLen > crcOffset) return null;

    let childToken = '';
    for (let j = 0; j < tokenLen; j++) {
      const b = buf[off + 2 + j];
      if (b < 0x21 || b > 0x7e) return null;
      childToken += String.fromCharCode(b);
    }

    const validChild = validateDm1ChildToken(childToken);
    if (!validChild) return null;

    const fileIdx = sqIdx & 0x03;
    const rankIdx = (sqIdx >> 2) & 0x03;
    const sq = `${String.fromCharCode(97 + fileIdx)}${rankIdx + 1}`;

    entries.push({
      sqIdx,
      sq,
      fileIdx,
      rankIdx,
      rotIdx,
      rotationDeg: (rotIdx * 90) as 0 | 90 | 180 | 270,
      childProtocol: validChild.protocol,
      childToken,
      accentHex: validChild.accentHex,
    });

    off += 2 + tokenLen;
  }

  if (off !== crcOffset) return null;

  const cleanTitle = titleTag.replace(/_+$/, '') || titleTag;
  return {
    version: 1,
    flags,
    boardTheme,
    boardThemeName: DM1_BOARD_THEMES[boardTheme],
    lightingMode,
    lightingModeName: DM1_LIGHTING_MODES[lightingMode],
    occupiedCount,
    titleTag,
    cleanTitle,
    catalogId: `DM-${cleanTitle}`,
    squaresLabel: entries.length > 0 ? entries.map((e) => e.sq).join('·') : 'empty',
    entries,
    crc32: expectedCrc32,
  };
}

function validatePv1SlotChild(slotId: number, child: string): boolean {
  switch (slotId) {
    case 0:
      if (child.startsWith('IM1-')) return DIGICARD_TOKEN_RE.test(child);
      if (child.startsWith('IM2-')) return decodeDigiCardSummary(child) !== null;
      return false;
    case 1:
      return decodeWs1Payload(child) !== null;
    case 2:
      return decodeVc1Payload(child) !== null;
    case 3:
      return decodeWb1Payload(child) !== null;
    case 4:
      return decodeSp1Payload(child) !== null;
    case 5:
      return decodeMp1Payload(child) !== null;
    case 6:
      return decodeDm1Payload(child) !== null;
    default:
      return false;
  }
}

function decodePv1Payload(token: string): DecodedPv1 | null {
  if (!token.startsWith('PV1-')) return null;
  const buf = decodeBase64UrlBytes(token.slice(4));
  if (!buf || buf.length < 20 || buf[0] !== 0x01) return null;

  const slotMask = buf[1];
  if (slotMask < 0x01 || slotMask > 0x7f) return null;

  const stageFlags = buf[2];
  if ((stageFlags & 0x80) !== 0) return null;
  const journeyStage = (stageFlags >> 4) & 0x07;
  const passportTheme = stageFlags & 0x0f;

  const milesMask = buf[3];
  if (milesMask > 0x1f) return null;

  let holderTag = '';
  for (let i = 12; i < 16; i++) {
    const ch = buf[i];
    const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
    if (!ok) return null;
    holderTag += String.fromCharCode(ch);
  }

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const crcOffset = buf.length - 4;
  const expectedCrc32 = dv.getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const totalUj = dv.getUint32(4, true) >>> 0;
  const issuedEpochMin = dv.getUint32(8, true) >>> 0;

  const expectedSlots: number[] = [];
  for (let bit = 0; bit < 7; bit++) {
    if ((slotMask & (1 << bit)) !== 0) {
      expectedSlots.push(bit);
    }
  }

  const slots: Pv1SlotEntry[] = [];
  let off = 16;
  for (const expectedSlotId of expectedSlots) {
    if (off + 3 > crcOffset) return null;
    const slotId = buf[off];
    if (slotId !== expectedSlotId) return null;

    const tokenLen = dv.getUint16(off + 1, true);
    if (tokenLen < 4 || off + 3 + tokenLen > crcOffset) return null;

    let childToken = '';
    for (let j = 0; j < tokenLen; j++) {
      const b = buf[off + 3 + j];
      if (b < 0x21 || b > 0x7e) return null;
      childToken += String.fromCharCode(b);
    }

    if (!validatePv1SlotChild(slotId, childToken)) return null;

    const spec = PV1_SLOT_SPECS[slotId];
    slots.push({
      slotId,
      code: spec.code,
      label: spec.label,
      accentHex: spec.hex,
      childToken,
    });
    off += 3 + tokenLen;
  }

  if (off !== crcOffset) return null;

  let milesCount = 0;
  for (let m = 0; m < 5; m++) {
    if ((milesMask & (1 << m)) !== 0) milesCount++;
  }

  const cleanHolder = holderTag.replace(/_+$/, '') || holderTag;
  const passportThemeName =
    passportTheme < PV1_PASSPORT_THEMES.length
      ? PV1_PASSPORT_THEMES[passportTheme]
      : `Reliquary-${passportTheme}`;

  return {
    version: 1,
    slotMask,
    slotCount: slots.length,
    stageFlags,
    journeyStage,
    passportTheme,
    passportThemeName,
    milesMask,
    milesCount,
    totalUj,
    totalJoules: Math.round((totalUj / 1_000_000) * 100) / 100,
    issuedEpochMin,
    holderTag,
    cleanHolder,
    catalogId: `PV-${cleanHolder}`,
    slotsLabel: slots.map((s) => s.code).join('+'),
    slots,
    crc32: expectedCrc32,
  };
}

let SHA256_TABLES: { h0: Uint32Array; k: Uint32Array } | null = null;

function getSha256Tables(): { h0: Uint32Array; k: Uint32Array } {
  if (SHA256_TABLES) return SHA256_TABLES;
  const primes: number[] = [];
  for (let cand = 2; primes.length < 64; cand++) {
    let isPrime = true;
    for (let d = 2; d * d <= cand; d++) {
      if (cand % d === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) primes.push(cand);
  }
  const frac32 = (v: number): number => Math.floor((v - Math.floor(v)) * 4294967296) >>> 0;
  const h0 = new Uint32Array(8);
  for (let i = 0; i < 8; i++) h0[i] = frac32(Math.sqrt(primes[i]));
  const k = new Uint32Array(64);
  for (let i = 0; i < 64; i++) k[i] = frac32(Math.cbrt(primes[i]));
  SHA256_TABLES = { h0, k };
  return SHA256_TABLES;
}

function rotr32(v: number, bits: number): number {
  return ((v >>> bits) | (v << (32 - bits))) >>> 0;
}

/** Pure-TypeScript synchronous FIPS 180-4 SHA-256 digest over concatenated byte slices. */
export function computeSha256Bytes(...parts: Uint8Array[]): Uint8Array {
  const { h0, k } = getSha256Tables();
  let totalLen = 0;
  for (const p of parts) totalLen += p.length;

  const paddedLen = (((totalLen + 9 + 63) >> 6) << 6);
  const blockBuf = new Uint8Array(paddedLen);
  let writeOff = 0;
  for (const p of parts) {
    blockBuf.set(p, writeOff);
    writeOff += p.length;
  }
  blockBuf[totalLen] = 0x80;
  const dv = new DataView(blockBuf.buffer);
  const bitLenHi = Math.floor(totalLen / 536870912) >>> 0;
  const bitLenLo = (totalLen << 3) >>> 0;
  dv.setUint32(paddedLen - 8, bitLenHi, false);
  dv.setUint32(paddedLen - 4, bitLenLo, false);

  let s0 = h0[0];
  let s1 = h0[1];
  let s2 = h0[2];
  let s3 = h0[3];
  let s4 = h0[4];
  let s5 = h0[5];
  let s6 = h0[6];
  let s7 = h0[7];
  const w = new Uint32Array(64);

  for (let chunkOff = 0; chunkOff < paddedLen; chunkOff += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = dv.getUint32(chunkOff + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const g0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const g1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + g0 + w[i - 7] + g1) >>> 0;
    }

    let a = s0;
    let b = s1;
    let c = s2;
    let d = s3;
    let e = s4;
    let f = s5;
    let g = s6;
    let h = s7;

    for (let i = 0; i < 64; i++) {
      const bigS1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + bigS1 + ch + k[i] + w[i]) >>> 0;
      const bigS0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (bigS0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }

    s0 = (s0 + a) >>> 0;
    s1 = (s1 + b) >>> 0;
    s2 = (s2 + c) >>> 0;
    s3 = (s3 + d) >>> 0;
    s4 = (s4 + e) >>> 0;
    s5 = (s5 + f) >>> 0;
    s6 = (s6 + g) >>> 0;
    s7 = (s7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outDv = new DataView(out.buffer);
  outDv.setUint32(0, s0, false);
  outDv.setUint32(4, s1, false);
  outDv.setUint32(8, s2, false);
  outDv.setUint32(12, s3, false);
  outDv.setUint32(16, s4, false);
  outDv.setUint32(20, s5, false);
  outDv.setUint32(24, s6, false);
  outDv.setUint32(28, s7, false);
  return out;
}

const PV2_WITNESS_PREFIX = new Uint8Array(
  Array.from('IM-PV2-WITNESS-v1|', (c) => c.charCodeAt(0)),
);
const PV2_CHARTER_PREFIX = new Uint8Array(
  Array.from('IM-PV2-CHARTER-v1|', (c) => c.charCodeAt(0)),
);
const TR1_BRACKET_PREFIX = new Uint8Array(
  Array.from('IM-TR1-BRACKET-v1|', (c) => c.charCodeAt(0)),
);
const RP1_CARTRIDGE_PREFIX = new Uint8Array(
  Array.from('IM-RP1-CARTRIDGE-v1|', (c) => c.charCodeAt(0)),
);
const AT1_LEAF_PREFIX = new Uint8Array(
  Array.from('IM-AT1-LEAF-v1|', (c) => c.charCodeAt(0)),
);
const AT1_NODE_PREFIX = new Uint8Array(
  Array.from('IM-AT1-NODE-v1|', (c) => c.charCodeAt(0)),
);

function bytesEqual8(a: Uint8Array, aOff: number, b: Uint8Array, bOff = 0): boolean {
  for (let i = 0; i < 8; i++) {
    if (a[aOff + i] !== b[bOff + i]) return false;
  }
  return true;
}

function bytesEqual16(a: Uint8Array, aOff: number, b: Uint8Array, bOff = 0): boolean {
  for (let i = 0; i < 16; i++) {
    if (a[aOff + i] !== b[bOff + i]) return false;
  }
  return true;
}

function bytesToUpperHex(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += bytes[offset + i].toString(16).padStart(2, '0').toUpperCase();
  }
  return out;
}

function validatePv2MemberToken(
  token: string,
): { protocol: Pv2MemberProtocol; accentHex: string } | null {
  if (token.startsWith('PV1-')) {
    return decodePv1Payload(token) ? { protocol: 'PV1', accentHex: '#38BDF8' } : null;
  }
  if (token.startsWith('DM1-')) {
    return decodeDm1Payload(token) ? { protocol: 'DM1', accentHex: '#34D399' } : null;
  }
  if (token.startsWith('MP1-')) {
    const mp = decodeMp1Payload(token);
    return mp ? { protocol: 'MP1', accentHex: mp.categoryHex } : null;
  }
  if (token.startsWith('SP1-')) {
    const sp = decodeSp1Payload(token);
    return sp
      ? { protocol: 'SP1', accentHex: sp.mounted?.hex ?? sp.slots[0]?.hex ?? '#1FEBF9' }
      : null;
  }
  if (token.startsWith('WB1-')) {
    return decodeWb1Payload(token) ? { protocol: 'WB1', accentHex: '#2EC7F5' } : null;
  }
  if (token.startsWith('VC1-')) {
    return decodeVc1Payload(token) ? { protocol: 'VC1', accentHex: '#0EA5E9' } : null;
  }
  if (token.startsWith('WS1-')) {
    return decodeWs1Payload(token) ? { protocol: 'WS1', accentHex: '#D9A441' } : null;
  }
  if (token.startsWith('IM1-')) {
    return DIGICARD_TOKEN_RE.test(token) ? { protocol: 'IM1', accentHex: '#E8B420' } : null;
  }
  if (token.startsWith('IM2-')) {
    return decodeDigiCardSummary(token) ? { protocol: 'IM2', accentHex: '#F59E0B' } : null;
  }
  return null;
}

function decodePv2Payload(token: string): DecodedPv2 | null {
  if (!token.startsWith('PV2-')) return null;
  const rawRest = token.slice(4);
  if (!rawRest) return null;

  let bodyB64 = rawRest;
  let cosigB64: string | null = null;
  const dotIdx = rawRest.indexOf('.');
  if (dotIdx !== -1) {
    if (dotIdx === 0 || rawRest.indexOf('.', dotIdx + 1) !== -1) return null;
    bodyB64 = rawRest.slice(0, dotIdx);
    cosigB64 = rawRest.slice(dotIdx + 1);
    if (!cosigB64) return null;
  }

  const buf = decodeBase64UrlBytes(bodyB64);
  if (!buf || buf.length < 70 || buf[0] !== 0x01) return null;

  const mcFlags = buf[1];
  const hasDm1 = ((mcFlags >> 7) & 0x01) === 1;
  const formationId = (mcFlags >> 4) & 0x07;
  const memberCount = mcFlags & 0x0f;
  if (formationId > 3 || memberCount < 2 || memberCount > 4) return null;

  const guildTheme = buf[2];
  if (guildTheme > 3) return null;

  const milesUnionMask = buf[3];
  if (milesUnionMask < 0x01 || milesUnionMask > 0x1f) return null;

  let hasCosigs = false;
  let cosigCount = 0;
  if (cosigB64 !== null) {
    const cosigsBuf = decodeBase64UrlBytes(cosigB64);
    if (!cosigsBuf || cosigsBuf.length < 98) return null;
    const sigCount = cosigsBuf[0];
    if (sigCount < 1 || sigCount > memberCount || cosigsBuf.length !== 1 + sigCount * 97) {
      return null;
    }
    const seenSigMembers = new Set<number>();
    for (let s = 0; s < sigCount; s++) {
      const mIdx = cosigsBuf[1 + s * 97];
      if (mIdx >= memberCount || seenSigMembers.has(mIdx)) return null;
      seenSigMembers.add(mIdx);
    }
    hasCosigs = true;
    cosigCount = sigCount;
  }

  let guildTag = '';
  for (let i = 12; i < 16; i++) {
    const ch = buf[i];
    const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
    if (!ok) return null;
    guildTag += String.fromCharCode(ch);
  }

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const crcOffset = buf.length - 4;
  const digestOffset = buf.length - 12;
  const expectedCrc32 = dv.getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const computedCharterSha = computeSha256Bytes(PV2_CHARTER_PREFIX, buf.subarray(0, digestOffset));
  if (!bytesEqual8(buf, digestOffset, computedCharterSha, 0)) return null;

  const totalConvoyUj = dv.getUint32(4, true) >>> 0;
  const charterEpochMin = dv.getUint32(8, true) >>> 0;
  const charterNonce = dv.getUint32(16, true) >>> 0;
  const nonceBytes = buf.subarray(16, 20);
  const guildTagBytes = buf.subarray(12, 16);

  const members: Pv2MemberEntry[] = [];
  const seenSquares = new Set<number>();
  let off = 20;

  for (let idx = 0; idx < memberCount; idx++) {
    if (off + 7 > digestOffset) return null;
    const rolePose = buf[off];
    const roleId = ((rolePose >> 6) & 0x03) as 0 | 1 | 2 | 3;
    const rotQuarter = ((rolePose >> 4) & 0x03) as 0 | 1 | 2 | 3;
    const sqIdx = rolePose & 0x0f;
    if (seenSquares.has(sqIdx)) return null;
    seenSquares.add(sqIdx);

    let callsign = '';
    for (let k = 0; k < 4; k++) {
      const ch = buf[off + 1 + k];
      const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
      if (!ok) return null;
      callsign += String.fromCharCode(ch);
    }
    const callsignBytes = buf.subarray(off + 1, off + 5);

    const tokenLen = dv.getUint16(off + 5, true);
    if (tokenLen < 4 || off + 7 + tokenLen + 8 > digestOffset) return null;

    const tokenBytes = buf.subarray(off + 7, off + 7 + tokenLen);
    let memberToken = '';
    for (let j = 0; j < tokenLen; j++) {
      const b = tokenBytes[j];
      if (b < 0x21 || b > 0x7e) return null;
      memberToken += String.fromCharCode(b);
    }

    const validMember = validatePv2MemberToken(memberToken);
    if (!validMember) return null;

    const idxAndPose = new Uint8Array([idx, rolePose]);
    const witnessSha = computeSha256Bytes(
      PV2_WITNESS_PREFIX,
      nonceBytes,
      guildTagBytes,
      idxAndPose,
      callsignBytes,
      tokenBytes,
    );
    const sealOff = off + 7 + tokenLen;
    if (!bytesEqual8(buf, sealOff, witnessSha, 0)) return null;

    const fileIdx = sqIdx & 0x03;
    const rankIdx = (sqIdx >> 2) & 0x03;
    const sq = `${String.fromCharCode(97 + fileIdx)}${rankIdx + 1}`;
    const cleanCallsign = callsign.replace(/_+$/, '') || callsign;

    members.push({
      memberIdx: idx,
      rolePose,
      roleId,
      roleName: PV2_MEMBER_ROLES[roleId],
      rotQuarter,
      rotationDeg: (rotQuarter * 90) as 0 | 90 | 180 | 270,
      sqIdx,
      sq,
      fileIdx,
      rankIdx,
      callsign,
      cleanCallsign,
      memberProtocol: validMember.protocol,
      memberToken,
      accentHex: validMember.accentHex,
      witnessSealHex: bytesToUpperHex(buf, sealOff, 8),
    });

    off += 7 + tokenLen + 8;
  }

  let dm1Token: string | null = null;
  let dm1: DecodedDm1 | null = null;
  if (hasDm1) {
    if (off + 2 > digestOffset) return null;
    const dm1Len = dv.getUint16(off, true);
    if (dm1Len < 4 || off + 2 + dm1Len > digestOffset) return null;
    let rawDm1 = '';
    for (let j = 0; j < dm1Len; j++) {
      const b = buf[off + 2 + j];
      if (b < 0x21 || b > 0x7e) return null;
      rawDm1 += String.fromCharCode(b);
    }
    const parsedDm1 = decodeDm1Payload(rawDm1);
    if (!parsedDm1) return null;
    dm1Token = rawDm1;
    dm1 = parsedDm1;
    off += 2 + dm1Len;
  }

  if (off !== digestOffset) return null;

  let milesCount = 0;
  for (let m = 0; m < 5; m++) {
    if ((milesUnionMask & (1 << m)) !== 0) milesCount++;
  }

  const cleanGuild = guildTag.replace(/_+$/, '') || guildTag;
  const fId = formationId as 0 | 1 | 2 | 3;
  const gTheme = guildTheme as 0 | 1 | 2 | 3;

  return {
    version: 1,
    mcFlags,
    hasDm1,
    formationId: fId,
    formationName: PV2_FORMATIONS[fId],
    memberCount,
    guildTheme: gTheme,
    guildThemeName: PV2_GUILD_THEMES[gTheme],
    milesUnionMask,
    milesCount,
    totalConvoyUj,
    totalConvoyJoules: Math.round((totalConvoyUj / 1_000_000) * 100) / 100,
    charterEpochMin,
    guildTag,
    cleanGuild,
    charterNonce,
    catalogId: `PV2-${cleanGuild}`,
    squaresLabel: members.map((m) => m.sq).join('·'),
    callsignsLabel: members.map((m) => m.cleanCallsign).join('+'),
    members,
    dm1Token,
    dm1,
    charterHash: bytesToUpperHex(buf, digestOffset, 8),
    crc32: expectedCrc32,
    hasCosigs,
    cosigCount,
  };
}

function validateTr1EntrantToken(
  token: string,
): { protocol: Tr1EntrantProtocol; accentHex: string } | null {
  if (token.startsWith('PV2-')) {
    return decodePv2Payload(token) ? { protocol: 'PV2', accentHex: '#F59E0B' } : null;
  }
  if (token.startsWith('PV1-')) {
    return decodePv1Payload(token) ? { protocol: 'PV1', accentHex: '#38BDF8' } : null;
  }
  if (token.startsWith('MP1-')) {
    const mp = decodeMp1Payload(token);
    return mp ? { protocol: 'MP1', accentHex: mp.categoryHex } : null;
  }
  if (token.startsWith('SP1-')) {
    const sp = decodeSp1Payload(token);
    return sp
      ? { protocol: 'SP1', accentHex: sp.mounted?.hex ?? sp.slots[0]?.hex ?? '#1FEBF9' }
      : null;
  }
  if (token.startsWith('WB1-')) {
    return decodeWb1Payload(token) ? { protocol: 'WB1', accentHex: '#2EC7F5' } : null;
  }
  if (token.startsWith('VC1-')) {
    return decodeVc1Payload(token) ? { protocol: 'VC1', accentHex: '#0EA5E9' } : null;
  }
  if (token.startsWith('WS1-')) {
    return decodeWs1Payload(token) ? { protocol: 'WS1', accentHex: '#D9A441' } : null;
  }
  if (token.startsWith('IM1-')) {
    return DIGICARD_TOKEN_RE.test(token) ? { protocol: 'IM1', accentHex: '#E8B420' } : null;
  }
  if (token.startsWith('IM2-')) {
    return decodeDigiCardSummary(token) ? { protocol: 'IM2', accentHex: '#F59E0B' } : null;
  }
  return null;
}

function decodeTr1Payload(token: string): DecodedTr1 | null {
  if (!token.startsWith('TR1-')) return null;
  const rawRest = token.slice(4);
  if (!rawRest) return null;

  let bodyB64 = rawRest;
  let arbiterSigB64: string | null = null;
  const dotIdx = rawRest.indexOf('.');
  if (dotIdx !== -1) {
    if (dotIdx === 0 || rawRest.indexOf('.', dotIdx + 1) !== -1) return null;
    bodyB64 = rawRest.slice(0, dotIdx);
    arbiterSigB64 = rawRest.slice(dotIdx + 1);
    if (!arbiterSigB64) return null;
  }

  let hasArbiterSig = false;
  if (arbiterSigB64 !== null) {
    const sigBuf = decodeBase64UrlBytes(arbiterSigB64);
    if (!sigBuf || sigBuf.length !== 96) return null;
    hasArbiterSig = true;
  }

  const buf = decodeBase64UrlBytes(bodyB64);
  if (!buf || buf.length < 124 || buf[0] !== 0x01) return null;

  const bracketFlags = buf[1];
  const trophyTheme = ((bracketFlags >> 6) & 0x03) as 0 | 1 | 2 | 3;
  const formatId = ((bracketFlags >> 4) & 0x03) as 0 | 1 | 2 | 3;
  const entrantCountRaw = bracketFlags & 0x0f;
  if (entrantCountRaw !== 4 && entrantCountRaw !== 8) return null;
  const entrantCount = entrantCountRaw as 4 | 8;

  const championSeedIdx = buf[2];
  if (championSeedIdx >= entrantCount) return null;

  const milesMask = buf[3];
  if (milesMask < 0x01 || milesMask > 0x1f) return null;

  let tourneyTag = '';
  for (let i = 12; i < 16; i++) {
    const ch = buf[i];
    const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
    if (!ok) return null;
    tourneyTag += String.fromCharCode(ch);
  }

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const crcOffset = buf.length - 4;
  const digestOffset = buf.length - 12;
  const expectedCrc32 = dv.getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const computedBracketSha = computeSha256Bytes(TR1_BRACKET_PREFIX, buf.subarray(0, digestOffset));
  if (!bytesEqual8(buf, digestOffset, computedBracketSha, 0)) return null;

  const totalBoutUj = dv.getUint32(4, true) >>> 0;
  const issuedEpochMin = dv.getUint32(8, true) >>> 0;
  const masterSeed = dv.getUint32(16, true) >>> 0;
  const championEloAfter = dv.getUint16(20, true);
  const eloDeltaTotal = dv.getInt16(22, true);

  const entrants: Tr1EntrantEntry[] = [];
  const seenSquares = new Set<number>();
  let off = 24;

  for (let idx = 0; idx < entrantCount; idx++) {
    if (off + 9 > digestOffset) return null;
    const sqRot = buf[off];
    if ((sqRot & 0xc0) !== 0) return null;
    const rotQuarter = ((sqRot >> 4) & 0x03) as 0 | 1 | 2 | 3;
    const sqIdx = sqRot & 0x0f;
    if (seenSquares.has(sqIdx)) return null;
    seenSquares.add(sqIdx);

    let callsign = '';
    for (let k = 0; k < 4; k++) {
      const ch = buf[off + 1 + k];
      const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
      if (!ok) return null;
      callsign += String.fromCharCode(ch);
    }

    const seedElo = dv.getUint16(off + 5, true);
    const tokenLen = dv.getUint16(off + 7, true);
    if (tokenLen < 4 || off + 9 + tokenLen > digestOffset) return null;

    let entrantToken = '';
    for (let j = 0; j < tokenLen; j++) {
      const b = buf[off + 9 + j];
      if (b < 0x21 || b > 0x7e) return null;
      entrantToken += String.fromCharCode(b);
    }

    const validEntrant = validateTr1EntrantToken(entrantToken);
    if (!validEntrant) return null;

    const fileIdx = sqIdx & 0x03;
    const rankIdx = (sqIdx >> 2) & 0x03;
    const sq = `${String.fromCharCode(97 + fileIdx)}${rankIdx + 1}`;
    const cleanCallsign = callsign.replace(/_+$/, '') || callsign;
    const isChampion = idx === championSeedIdx;

    entrants.push({
      seedIdx: idx,
      sqRot,
      rotQuarter,
      rotationDeg: (rotQuarter * 90) as 0 | 90 | 180 | 270,
      sqIdx,
      sq,
      fileIdx,
      rankIdx,
      callsign,
      cleanCallsign,
      seedElo,
      entrantProtocol: validEntrant.protocol,
      entrantToken,
      accentHex: validEntrant.accentHex,
      isChampion,
    });

    off += 9 + tokenLen;
  }

  const matchCount: 3 | 7 = entrantCount === 4 ? 3 : 7;
  if (off + matchCount * 12 !== digestOffset) return null;

  const matches: Tr1MatchEntry[] = [];
  const winners: number[] = [];
  let boutUjSum = 0;

  for (let m = 0; m < matchCount; m++) {
    let expectedA: number;
    let expectedB: number;
    let roundIdx: number;
    if (entrantCount === 4) {
      if (m === 0) {
        expectedA = 0;
        expectedB = 3;
        roundIdx = 0;
      } else if (m === 1) {
        expectedA = 1;
        expectedB = 2;
        roundIdx = 0;
      } else {
        expectedA = winners[0];
        expectedB = winners[1];
        roundIdx = 1;
      }
    } else {
      if (m === 0) {
        expectedA = 0;
        expectedB = 7;
        roundIdx = 0;
      } else if (m === 1) {
        expectedA = 3;
        expectedB = 4;
        roundIdx = 0;
      } else if (m === 2) {
        expectedA = 1;
        expectedB = 6;
        roundIdx = 0;
      } else if (m === 3) {
        expectedA = 2;
        expectedB = 5;
        roundIdx = 0;
      } else if (m === 4) {
        expectedA = winners[0];
        expectedB = winners[1];
        roundIdx = 1;
      } else if (m === 5) {
        expectedA = winners[2];
        expectedB = winners[3];
        roundIdx = 1;
      } else {
        expectedA = winners[4];
        expectedB = winners[5];
        roundIdx = 2;
      }
    }

    const slotA = buf[off];
    const slotB = buf[off + 1];
    if (slotA !== expectedA || slotB !== expectedB) return null;

    const packedScores = buf[off + 2];
    const scoreA = (packedScores >> 4) & 0x0f;
    const scoreB = packedScores & 0x0f;
    if (scoreA === scoreB) return null;

    const winnerAndElo = buf[off + 3];
    const winnerIsB = ((winnerAndElo >> 7) & 0x01) === 1;
    const eloSwing = winnerAndElo & 0x7f;
    if (winnerIsB ? scoreB <= scoreA : scoreA <= scoreB) return null;

    const winnerSlot = winnerIsB ? slotB : slotA;
    const matchSeed = dv.getUint32(off + 4, true) >>> 0;
    const boutUj = dv.getUint32(off + 8, true) >>> 0;

    winners.push(winnerSlot);
    boutUjSum += boutUj;

    matches.push({
      matchIdx: m,
      roundIdx,
      slotA,
      slotB,
      scoreA,
      scoreB,
      winnerIsB,
      winnerSlot,
      eloSwing,
      matchSeed,
      boutUj,
    });

    off += 12;
  }

  if (boutUjSum !== totalBoutUj) return null;
  if (winners[matchCount - 1] !== championSeedIdx) return null;

  let milesCount = 0;
  for (let m = 0; m < 5; m++) {
    if ((milesMask & (1 << m)) !== 0) milesCount++;
  }

  const cleanTourney = tourneyTag.replace(/_+$/, '') || tourneyTag;
  const championCallsign = entrants[championSeedIdx]?.cleanCallsign ?? cleanTourney;

  return {
    version: 1,
    bracketFlags,
    trophyTheme,
    trophyThemeName: TR1_TROPHY_THEMES[trophyTheme],
    formatId,
    formatName: TR1_FORMATS[formatId],
    entrantCount,
    matchCount,
    championSeedIdx,
    championCallsign,
    milesMask,
    milesCount,
    totalBoutUj,
    totalBoutJoules: Math.round((totalBoutUj / 1_000_000) * 100) / 100,
    issuedEpochMin,
    tourneyTag,
    cleanTourney,
    masterSeed,
    championEloAfter,
    eloDeltaTotal,
    catalogId: `TR1-${cleanTourney}`,
    squaresLabel: entrants.map((e) => e.sq).join('·'),
    callsignsLabel: entrants.map((e) => e.cleanCallsign).join('·'),
    entrants,
    matches,
    bracketHash: bytesToUpperHex(buf, digestOffset, 8),
    crc32: expectedCrc32,
    hasArbiterSig,
  };
}

function validateRp1ActorToken(
  token: string,
): { protocol: Rp1ActorProtocol; accentHex: string } | null {
  if (token.startsWith('TR1-')) {
    return decodeTr1Payload(token) ? { protocol: 'TR1', accentHex: '#FBBF24' } : null;
  }
  const sub = validateTr1EntrantToken(token);
  return sub ? { protocol: sub.protocol, accentHex: sub.accentHex } : null;
}

function decodeRp1Payload(token: string): DecodedRp1 | null {
  if (!token.startsWith('RP1-')) return null;
  const rawRest = token.slice(4);
  if (!rawRest) return null;

  let bodyB64 = rawRest;
  let refereeSigB64: string | null = null;
  const dotIdx = rawRest.indexOf('.');
  if (dotIdx !== -1) {
    if (dotIdx === 0 || rawRest.indexOf('.', dotIdx + 1) !== -1) return null;
    bodyB64 = rawRest.slice(0, dotIdx);
    refereeSigB64 = rawRest.slice(dotIdx + 1);
    if (!refereeSigB64) return null;
  }

  let hasRefereeSig = false;
  if (refereeSigB64 !== null) {
    const sigBuf = decodeBase64UrlBytes(refereeSigB64);
    if (!sigBuf || sigBuf.length !== 96) return null;
    hasRefereeSig = true;
  }

  const buf = decodeBase64UrlBytes(bodyB64);
  if (!buf || buf.length < 63 || buf[0] !== 0x01) return null;

  const cartridgeFlags = buf[1];
  const shellTheme = ((cartridgeFlags >> 6) & 0x03) as 0 | 1 | 2 | 3;
  const mileDomainRaw = (cartridgeFlags >> 3) & 0x07;
  const actorCountRaw = cartridgeFlags & 0x07;
  if (mileDomainRaw > 4 || (actorCountRaw !== 1 && actorCountRaw !== 2)) return null;
  const mileDomain = mileDomainRaw as 0 | 1 | 2 | 3 | 4;
  const actorCount = actorCountRaw as 1 | 2;

  const tickRateRaw = buf[2];
  if (tickRateRaw !== 30 && tickRateRaw !== 60 && tickRateRaw !== 120) return null;
  const tickRateHz = tickRateRaw as 30 | 60 | 120;

  const winnerAndMiles = buf[3];
  if ((winnerAndMiles & 0x80) !== 0) return null;
  const winnerActorRaw = (winnerAndMiles >> 5) & 0x03;
  const milesMask = winnerAndMiles & 0x1f;
  if (milesMask < 0x01 || milesMask > 0x1f) return null;
  if (winnerActorRaw > 2 || (winnerActorRaw === 1 && actorCount < 2)) return null;
  const winnerActor = winnerActorRaw as 0 | 1 | 2;

  let replayTag = '';
  for (let i = 20; i < 24; i++) {
    const ch = buf[i];
    const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
    if (!ok) return null;
    replayTag += String.fromCharCode(ch);
  }

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const crcOffset = buf.length - 4;
  const digestOffset = buf.length - 12;
  const expectedCrc32 = dv.getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const computedReplaySha = computeSha256Bytes(RP1_CARTRIDGE_PREFIX, buf.subarray(0, digestOffset));
  if (!bytesEqual8(buf, digestOffset, computedReplaySha, 0)) return null;

  const simSeed = dv.getUint32(4, true) >>> 0;
  const totalUj = dv.getUint32(8, true) >>> 0;
  const sfpLo = dv.getUint32(12, true) >>> 0;
  const sfpHi = dv.getUint32(16, true) >>> 0;
  const stateFingerprint = `0x${sfpHi.toString(16).padStart(8, '0')}${sfpLo.toString(16).padStart(8, '0')}`;
  const issuedEpochMin = dv.getUint32(24, true) >>> 0;
  const totalFrames = dv.getUint16(28, true);
  const rleCount = dv.getUint16(30, true);
  const peakComboOrSpeed = dv.getUint16(32, true);
  const finalScorePacked = dv.getUint16(34, true);
  if (totalFrames === 0 || rleCount === 0) return null;

  const actors: Rp1ActorEntry[] = [];
  const seenSquares = new Set<number>();
  let off = 36;

  for (let idx = 0; idx < actorCount; idx++) {
    if (off + 7 > digestOffset) return null;
    const sqRot = buf[off];
    if ((sqRot & 0xc0) !== 0) return null;
    const rotQuarter = ((sqRot >> 4) & 0x03) as 0 | 1 | 2 | 3;
    const sqIdx = sqRot & 0x0f;
    if (seenSquares.has(sqIdx)) return null;
    seenSquares.add(sqIdx);

    let callsign = '';
    for (let k = 0; k < 4; k++) {
      const ch = buf[off + 1 + k];
      const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
      if (!ok) return null;
      callsign += String.fromCharCode(ch);
    }

    const tokenLen = dv.getUint16(off + 5, true);
    if (tokenLen < 4 || off + 7 + tokenLen > digestOffset) return null;

    let actorToken = '';
    for (let j = 0; j < tokenLen; j++) {
      const b = buf[off + 7 + j];
      if (b < 0x21 || b > 0x7e) return null;
      actorToken += String.fromCharCode(b);
    }

    const validActor = validateRp1ActorToken(actorToken);
    if (!validActor) return null;

    const fileIdx = sqIdx & 0x03;
    const rankIdx = (sqIdx >> 2) & 0x03;
    const sq = `${String.fromCharCode(97 + fileIdx)}${rankIdx + 1}`;
    const cleanCallsign = callsign.replace(/_+$/, '') || callsign;

    actors.push({
      actorIdx: idx,
      sqRot,
      rotQuarter,
      rotationDeg: (rotQuarter * 90) as 0 | 90 | 180 | 270,
      sqIdx,
      sq,
      fileIdx,
      rankIdx,
      callsign,
      cleanCallsign,
      actorProtocol: validActor.protocol,
      actorToken,
      accentHex: validActor.accentHex,
      isWinner: winnerActor === idx,
    });

    off += 7 + tokenLen;
  }

  if (off + rleCount * 4 !== digestOffset) return null;

  const rleStream: Rp1RleEntry[] = [];
  let holdSum = 0;
  for (let r = 0; r < rleCount; r++) {
    const holdFrames = buf[off];
    const eventCode = buf[off + 1];
    const inputsMask = dv.getUint16(off + 2, true);
    if (holdFrames < 1 || eventCode > 7) return null;
    holdSum += holdFrames;
    rleStream.push({
      rleIdx: r,
      holdFrames,
      eventCode,
      inputsMask,
    });
    off += 4;
  }

  if (holdSum !== totalFrames) return null;

  let milesCount = 0;
  for (let m = 0; m < 5; m++) {
    if ((milesMask & (1 << m)) !== 0) milesCount++;
  }

  const cleanReplay = replayTag.replace(/_+$/, '') || replayTag;
  const winnerCallsign =
    winnerActor === 0
      ? (actors[0]?.cleanCallsign ?? cleanReplay)
      : winnerActor === 1
        ? (actors[1]?.cleanCallsign ?? cleanReplay)
        : actors.map((a) => a.cleanCallsign).join('+');

  return {
    version: 1,
    cartridgeFlags,
    shellTheme,
    shellThemeName: RP1_SHELL_THEMES[shellTheme],
    mileDomain,
    mileDomainName: RP1_MILE_DOMAINS[mileDomain],
    actorCount,
    tickRateHz,
    winnerAndMiles,
    winnerActor,
    winnerCallsign,
    milesMask,
    milesCount,
    simSeed,
    totalUj,
    totalJoules: Math.round((totalUj / 1_000_000) * 100) / 100,
    stateFingerprint,
    replayTag,
    cleanReplay,
    issuedEpochMin,
    totalFrames,
    durationSec: Math.round((totalFrames / tickRateHz) * 100) / 100,
    rleCount,
    peakComboOrSpeed,
    finalScorePacked,
    scoreA: (finalScorePacked >> 8) & 0xff,
    scoreB: finalScorePacked & 0xff,
    catalogId: `RP1-${cleanReplay}`,
    squaresLabel: actors.map((a) => a.sq).join('·'),
    callsignsLabel: actors.map((a) => a.cleanCallsign).join(' vs '),
    actors,
    rleStream,
    replayHash: bytesToUpperHex(buf, digestOffset, 8),
    crc32: expectedCrc32,
    hasRefereeSig,
  };
}

function decodeCfs1Payload(token: string): DecodedCfs1Signal | null {
  if (!token.startsWith('CFS1-')) return null;
  const bodyB64 = token.slice(5);
  if (!bodyB64) return null;
  const buf = decodeBase64UrlBytes(bodyB64);
  if (!buf || buf.length < 18 + 4 + 22 + 32 + 1 + 4 || buf[0] !== 0x01) return null;

  const flags = buf[1];
  if ((flags & 0x02) !== 0) return null;
  const dtlsIdx = (flags >> 6) & 0x03;
  const gameMode = (flags >> 2) & 0x07;
  const isAnswer = (flags & 0x01) === 1;

  const ufragLen = buf[2];
  const pwdLen = buf[3];
  if (ufragLen < 4 || ufragLen > 32 || pwdLen < 22 || pwdLen > 64) return null;

  let callsign = '';
  for (let i = 12; i < 16; i++) {
    const ch = buf[i];
    const ok = (ch >= 0x41 && ch <= 0x5a) || (ch >= 0x30 && ch <= 0x39) || ch === 0x5f;
    if (!ok) return null;
    callsign += String.fromCharCode(ch);
  }

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const crcOffset = buf.length - 4;
  const expectedCrc32 = dv.getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const sessionId = dv.getUint32(4, true) >>> 0;
  const roomSeed = dv.getUint32(8, true) >>> 0;
  const sctpPort = dv.getUint16(16, true);
  if (sctpPort === 0) return null;

  let off = 18;
  if (off + ufragLen + pwdLen + 32 + 1 > crcOffset) return null;

  let ufrag = '';
  for (let i = 0; i < ufragLen; i++) {
    const b = buf[off + i];
    if (b < 0x21 || b > 0x7e) return null;
    ufrag += String.fromCharCode(b);
  }
  off += ufragLen;

  let pwd = '';
  for (let i = 0; i < pwdLen; i++) {
    const b = buf[off + i];
    if (b < 0x21 || b > 0x7e) return null;
    pwd += String.fromCharCode(b);
  }
  off += pwdLen;

  const dtlsSha256Hex = bytesToUpperHex(buf, off, 32);
  const fpOctets: string[] = [];
  for (let i = 0; i < 32; i++) {
    fpOctets.push(buf[off + i].toString(16).padStart(2, '0').toUpperCase());
  }
  const dtlsSdpFingerprint = fpOctets.join(':');
  off += 32;

  const candCount = buf[off];
  off += 1;
  if (candCount > 8 || off + candCount * 8 !== crcOffset) return null;

  const candidates: Cfs1IceCandidate[] = [];
  for (let c = 0; c < candCount; c++) {
    const ip = `${buf[off]}.${buf[off + 1]}.${buf[off + 2]}.${buf[off + 3]}`;
    const port = dv.getUint16(off + 4, true);
    const candTypeByte = buf[off + 6];
    const component = buf[off + 7];
    if (port === 0 || candTypeByte > 3 || component === 0) return null;
    candidates.push({
      ip,
      port,
      candType: CFS1_CANDIDATE_TYPES[candTypeByte],
      component,
    });
    off += 8;
  }

  return {
    version: 1,
    flags,
    dtlsSetup: CFS1_DTLS_SETUPS[dtlsIdx],
    gameMode,
    isAnswer,
    sdpType: isAnswer ? 'answer' : 'offer',
    ufragLen,
    pwdLen,
    sessionId,
    roomSeed,
    callsign,
    cleanCallsign: callsign.replace(/_+$/, '') || callsign,
    sctpPort,
    ufrag,
    pwd,
    dtlsSha256Hex,
    dtlsSdpFingerprint,
    candCount,
    candidates,
    crc32: expectedCrc32,
  };
}

function isAt1TagAsciiByte(ch: number): boolean {
  return (
    (ch >= 0x41 && ch <= 0x5a) ||
    (ch >= 0x30 && ch <= 0x39) ||
    ch === 0x5f ||
    ch === 0x2d
  );
}

function decodeAt1Payload(token: string): DecodedAt1 | null {
  if (!token.startsWith('AT1-')) return null;
  const rawRest = token.slice(4);
  if (!rawRest) return null;

  let bodyB64 = rawRest;
  let sealB64: string | null = null;
  const dotIdx = rawRest.indexOf('.');
  if (dotIdx !== -1) {
    if (dotIdx === 0 || rawRest.indexOf('.', dotIdx + 1) !== -1) return null;
    bodyB64 = rawRest.slice(0, dotIdx);
    sealB64 = rawRest.slice(dotIdx + 1);
    if (!sealB64) return null;
  }

  const buf = decodeBase64UrlBytes(bodyB64);
  // Minimum valid AT1 body: 56B header + 0B anchor + 16B (depth=1) + 16B root + 4B CRC-32 = 92B
  if (!buf || buf.length < 92 || buf[0] !== 0x01) return null;

  const flags = buf[1];
  const astrolabeTheme = (flags & 0x03) as 0 | 1 | 2 | 3;
  const laureateRankRaw = (flags >> 2) & 0x07;
  const proofDepthRaw = (flags >> 5) & 0x07;
  if (laureateRankRaw > 4 || proofDepthRaw < 1 || proofDepthRaw > 4) return null;
  const laureateRank = laureateRankRaw as 0 | 1 | 2 | 3 | 4;
  const proofDepth = proofDepthRaw as 1 | 2 | 3 | 4;

  const squareRot = buf[2];
  if ((squareRot & 0xc0) !== 0) return null;
  const rotQuarter = ((squareRot >> 4) & 0x03) as 0 | 1 | 2 | 3;
  const sqIdx = squareRot & 0x0f;
  const fileIdx = sqIdx & 3;
  const rankIdx = (sqIdx >> 2) & 3;
  const sq = `${String.fromCharCode(97 + fileIdx)}${rankIdx + 1}`;
  const rotationDeg = (rotQuarter * 90) as 0 | 90 | 180 | 270;

  const milesMask = buf[3];
  if (milesMask < 0x01 || milesMask > 0x1f) return null;

  let seasonTag = '';
  for (let i = 4; i < 8; i++) {
    if (!isAt1TagAsciiByte(buf[i])) return null;
    seasonTag += String.fromCharCode(buf[i]);
  }
  let callsign = '';
  for (let i = 8; i < 12; i++) {
    if (!isAt1TagAsciiByte(buf[i])) return null;
    callsign += String.fromCharCode(buf[i]);
  }

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const eloBefore = dv.getUint16(12, true);
  const eloAfter = dv.getUint16(14, true);
  const matchesWon = dv.getUint16(16, true);
  const matchesPlayed = dv.getUint16(18, true);
  if (matchesPlayed < 1 || matchesWon > matchesPlayed) return null;

  const totalUj = dv.getUint32(20, true) >>> 0;
  const fpLo = dv.getUint32(24, true) >>> 0;
  const fpHi = dv.getUint32(28, true) >>> 0;
  const stateFingerprint = `0x${fpHi.toString(16).padStart(8, '0')}${fpLo.toString(16).padStart(8, '0')}`;
  const issuedEpochMin = dv.getUint32(32, true) >>> 0;
  const leafIndex = dv.getUint16(36, true);
  if (leafIndex >= (1 << proofDepth)) return null;

  const anchorTokenLen = dv.getUint16(38, true);
  if (anchorTokenLen > 120) return null;

  const expectedBodyLen = 56 + anchorTokenLen + proofDepth * 16 + 16 + 4;
  if (buf.length !== expectedBodyLen) return null;

  const crcOffset = buf.length - 4;
  const expectedCrc32 = dv.getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  let anchorToken = '';
  for (let i = 0; i < anchorTokenLen; i++) {
    const ch = buf[56 + i];
    if (ch < 0x21 || ch > 0x7e) return null;
    anchorToken += String.fromCharCode(ch);
  }

  // SHA-256-128 Merkle branch verification
  const leafPreimage = buf.subarray(0, 56 + anchorTokenLen);
  const leafHash16 = computeSha256Bytes(AT1_LEAF_PREFIX, leafPreimage).subarray(0, 16);
  const leafHashHex = bytesToUpperHex(leafHash16, 0, 16);

  let cur: Uint8Array = leafHash16;
  const siblingHexes: string[] = [];
  const pairBuf = new Uint8Array(32);
  let sibOff = 56 + anchorTokenLen;
  for (let lvl = 0; lvl < proofDepth; lvl++) {
    const sib = buf.subarray(sibOff, sibOff + 16);
    siblingHexes.push(bytesToUpperHex(sib, 0, 16));
    if (((leafIndex >> lvl) & 1) === 0) {
      pairBuf.set(cur, 0);
      pairBuf.set(sib, 16);
    } else {
      pairBuf.set(sib, 0);
      pairBuf.set(cur, 16);
    }
    cur = computeSha256Bytes(AT1_NODE_PREFIX, pairBuf).subarray(0, 16);
    sibOff += 16;
  }

  const merkleRoot16 = buf.subarray(sibOff, sibOff + 16);
  if (!bytesEqual16(cur, 0, merkleRoot16, 0)) return null;
  const merkleRootHex = bytesToUpperHex(merkleRoot16, 0, 16);

  let hasChancellorSeal = false;
  let chancellorPubHex: string | null = null;
  if (sealB64 !== null) {
    const sealBytes = decodeBase64UrlBytes(sealB64);
    if (!sealBytes || sealBytes.length !== 96) return null;
    hasChancellorSeal = true;
    chancellorPubHex = bytesToUpperHex(sealBytes, 0, 32);
  }

  let milesCount = 0;
  for (let m = 0; m < 5; m++) {
    if ((milesMask & (1 << m)) !== 0) milesCount++;
  }

  const anchorDash = anchorToken.indexOf('-');
  const anchorProtocol =
    anchorDash > 0 && anchorDash <= 4 ? anchorToken.slice(0, anchorDash) : null;
  const eloDelta = eloAfter - eloBefore;
  const eloDeltaLabel = eloDelta >= 0 ? `+${eloDelta}` : `${eloDelta}`;
  const cleanSeason = seasonTag.replace(/[_-]+$/, '') || seasonTag;
  const cleanCallsign = callsign.replace(/[_-]+$/, '') || callsign;
  const catalogId = `ATST-${String(laureateRank + 1).padStart(2, '0')}`;

  return {
    version: 1,
    flags,
    astrolabeTheme,
    astrolabeThemeName: AT1_ASTROLABE_THEMES[astrolabeTheme],
    laureateRank,
    laureateRankName: AT1_LAUREATE_RANKS[laureateRank],
    proofDepth,
    squareRot,
    sqIdx,
    sq,
    fileIdx,
    rankIdx,
    rotQuarter,
    rotationDeg,
    milesMask,
    milesCount,
    seasonTag,
    cleanSeason,
    callsign,
    cleanCallsign,
    eloBefore,
    eloAfter,
    eloDelta,
    eloDeltaLabel,
    matchesWon,
    matchesPlayed,
    totalUj,
    totalJoules: Math.round((totalUj / 1_000_000) * 100) / 100,
    stateFingerprint,
    issuedEpochMin,
    leafIndex,
    anchorTokenLen,
    anchorToken,
    anchorProtocol,
    tr1BracketDigestHex: bytesToUpperHex(buf, 40, 8),
    rp1ReplayHashHex: bytesToUpperHex(buf, 48, 8),
    leafHashHex,
    siblingHexes,
    merkleRootHex,
    crc32: expectedCrc32,
    crc32Hex: expectedCrc32.toString(16).padStart(8, '0').toUpperCase(),
    catalogId,
    hasChancellorSeal,
    chancellorPubHex,
  };
}

const SB1_MANIFEST_PREFIX = new TextEncoder().encode('IM-SB1-MANIFEST-v1|');
export const SB1_BUNDLE_SEAL_PREFIX = new TextEncoder().encode('IM-SB1-BUNDLE-v1|');

function encodeBase64UrlBytes(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function validateSb1EntryToken(
  protoCode: number,
  token: string,
): { protocol: Sb1EntryProtocol; accentHex: string } | null {
  if (protoCode < 0 || protoCode >= SB1_PROTO_CODES.length) return null;
  const expectedProto = SB1_PROTO_CODES[protoCode];
  if (!token.startsWith(`${expectedProto}-`)) return null;
  switch (expectedProto) {
    case 'IM1':
      return DIGICARD_TOKEN_RE.test(token) ? { protocol: 'IM1', accentHex: '#E8B420' } : null;
    case 'IM2':
      return decodeDigiCardSummary(token) ? { protocol: 'IM2', accentHex: '#F59E0B' } : null;
    case 'WS1':
      return decodeWs1Payload(token) ? { protocol: 'WS1', accentHex: '#D9A441' } : null;
    case 'VC1':
      return decodeVc1Payload(token) ? { protocol: 'VC1', accentHex: '#0EA5E9' } : null;
    case 'WB1':
      return decodeWb1Payload(token) ? { protocol: 'WB1', accentHex: '#2EC7F5' } : null;
    case 'SP1': {
      const sp = decodeSp1Payload(token);
      return sp
        ? { protocol: 'SP1', accentHex: sp.mounted?.hex ?? sp.slots[0]?.hex ?? '#1FEBF9' }
        : null;
    }
    case 'MP1': {
      const mp = decodeMp1Payload(token);
      return mp ? { protocol: 'MP1', accentHex: mp.categoryHex } : null;
    }
    case 'DM1':
      return decodeDm1Payload(token) ? { protocol: 'DM1', accentHex: '#38BDF8' } : null;
    case 'PV1':
      return decodePv1Payload(token) ? { protocol: 'PV1', accentHex: '#38BDF8' } : null;
    case 'PV2':
      return decodePv2Payload(token) ? { protocol: 'PV2', accentHex: '#F59E0B' } : null;
    case 'TR1':
      return decodeTr1Payload(token) ? { protocol: 'TR1', accentHex: '#FBBF24' } : null;
    case 'RP1':
      return decodeRp1Payload(token) ? { protocol: 'RP1', accentHex: '#22D3EE' } : null;
    case 'CFS1':
      return decodeCfs1Payload(token) ? { protocol: 'CFS1', accentHex: '#34D399' } : null;
    case 'AT1':
      return decodeAt1Payload(token) ? { protocol: 'AT1', accentHex: '#FDE047' } : null;
  }
}

function decodeSb1Payload(token: string): DecodedSb1 | null {
  if (!token.startsWith('SB1-')) return null;
  const rawRest = token.slice(4);
  if (!rawRest) return null;

  let bodyB64 = rawRest;
  let sealB64: string | null = null;
  const dotIdx = rawRest.indexOf('.');
  if (dotIdx !== -1) {
    if (dotIdx === 0 || rawRest.indexOf('.', dotIdx + 1) !== -1) return null;
    bodyB64 = rawRest.slice(0, dotIdx);
    sealB64 = rawRest.slice(dotIdx + 1);
    if (!sealB64) return null;
  }

  let hasCuratorSeal = false;
  let curatorPubHex: string | null = null;
  if (sealB64 !== null) {
    const sealBytes = decodeBase64UrlBytes(sealB64);
    if (!sealBytes || sealBytes.length !== 96 || encodeBase64UrlBytes(sealBytes) !== sealB64) {
      return null;
    }
    hasCuratorSeal = true;
    curatorPubHex = bytesToUpperHex(sealBytes, 0, 32);
  }

  const buf = decodeBase64UrlBytes(bodyB64);
  // Minimum valid SB1 body: 36B header + 12B (4B + 8B min entry) + 16B digest + 4B CRC-32 = 68B
  if (!buf || buf.length < 68 || buf[0] !== 0x01 || encodeBase64UrlBytes(buf) !== bodyB64) {
    return null;
  }

  const flags = buf[1];
  if ((flags & 0x80) !== 0) return null;
  const chestTheme = (flags & 0x03) as 0 | 1 | 2 | 3;
  const archiveTier = ((flags >> 2) & 0x03) as 0 | 1 | 2 | 3;
  const entryCount = ((flags >> 4) & 0x07) + 1;
  if (entryCount < 1 || entryCount > 8) return null;

  const primarySquareRot = buf[2];
  if ((primarySquareRot & 0xc0) !== 0) return null;
  const primaryRotQuarter = ((primarySquareRot >> 4) & 0x03) as 0 | 1 | 2 | 3;
  const primarySqIdx = primarySquareRot & 0x0f;
  const primaryFileIdx = primarySqIdx & 3;
  const primaryRankIdx = (primarySqIdx >> 2) & 3;
  const primarySq = `${String.fromCharCode(97 + primaryFileIdx)}${primaryRankIdx + 1}`;
  const primaryRotationDeg = (primaryRotQuarter * 90) as 0 | 90 | 180 | 270;

  const milesMask = buf[3];
  if (milesMask < 0x01 || milesMask > 0x1f) return null;
  if (buf[35] !== 0x00) return null;

  let bundleTag = '';
  for (let i = 4; i < 8; i++) {
    if (!isAt1TagAsciiByte(buf[i])) return null;
    bundleTag += String.fromCharCode(buf[i]);
  }
  let curatorCallsign = '';
  for (let i = 8; i < 12; i++) {
    if (!isAt1TagAsciiByte(buf[i])) return null;
    curatorCallsign += String.fromCharCode(buf[i]);
  }

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const crcOffset = buf.length - 4;
  const digestOffset = buf.length - 20;
  const expectedCrc32 = dv.getUint32(crcOffset, true) >>> 0;
  if (computeIeeeCrc32(buf, crcOffset) !== expectedCrc32) return null;

  const computedManifestSha = computeSha256Bytes(SB1_MANIFEST_PREFIX, buf.subarray(0, digestOffset));
  if (!bytesEqual16(buf, digestOffset, computedManifestSha, 0)) return null;

  const seasonSeed = dv.getUint32(12, true) >>> 0;
  const totalUj = dv.getUint32(16, true) >>> 0;
  const fpLo = dv.getUint32(20, true) >>> 0;
  const fpHi = dv.getUint32(24, true) >>> 0;
  const stateFingerprint = `0x${fpHi.toString(16).padStart(8, '0')}${fpLo.toString(16).padStart(8, '0')}`;
  const issuedEpochMin = dv.getUint32(28, true) >>> 0;
  const fountainBlockBytes = dv.getUint16(32, true);
  const kBlocks = buf[34];
  if (
    fountainBlockBytes < 32 ||
    fountainBlockBytes > 128 ||
    kBlocks < 1 ||
    kBlocks > 64 ||
    Math.ceil(buf.length / fountainBlockBytes) !== kBlocks
  ) {
    return null;
  }

  const entries: Sb1BundleEntry[] = [];
  let off = 36;

  for (let idx = 0; idx < entryCount; idx++) {
    if (off + 4 > digestOffset) return null;
    const protoCode = buf[off];
    const slotSquareRot = buf[off + 1];
    if ((slotSquareRot & 0xc0) !== 0) return null;
    const rotQuarter = ((slotSquareRot >> 4) & 0x03) as 0 | 1 | 2 | 3;
    const sqIdx = slotSquareRot & 0x0f;

    const tokenLen = dv.getUint16(off + 2, true);
    if (tokenLen < 8 || tokenLen > 2048 || off + 4 + tokenLen > digestOffset) return null;

    let entryToken = '';
    for (let j = 0; j < tokenLen; j++) {
      const ch = buf[off + 4 + j];
      if (ch < 0x21 || ch > 0x7e) return null;
      entryToken += String.fromCharCode(ch);
    }

    const validEntry = validateSb1EntryToken(protoCode, entryToken);
    if (!validEntry) return null;

    const fileIdx = sqIdx & 3;
    const rankIdx = (sqIdx >> 2) & 3;
    const sq = `${String.fromCharCode(97 + fileIdx)}${rankIdx + 1}`;
    entries.push({
      entryIdx: idx,
      protoCode,
      protocol: validEntry.protocol,
      slotSquareRot,
      sqIdx,
      sq,
      fileIdx,
      rankIdx,
      rotQuarter,
      rotationDeg: (rotQuarter * 90) as 0 | 90 | 180 | 270,
      tokenLen,
      entryToken,
      accentHex: validEntry.accentHex,
    });
    off += 4 + tokenLen;
  }

  if (off !== digestOffset) return null;

  let milesCount = 0;
  for (let m = 0; m < 5; m++) {
    if ((milesMask & (1 << m)) !== 0) milesCount++;
  }

  const unsignedToken = `SB1-${bodyB64}`;
  const cleanBundleTag = bundleTag.replace(/[_-]+$/, '') || bundleTag;
  const cleanCallsign = curatorCallsign.replace(/[_-]+$/, '') || curatorCallsign;
  const catalogId =
    unsignedToken === CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN || cleanBundleTag === 'SB01'
      ? 'SBND-01'
      : unsignedToken === CANONICAL_SB1_GRAND_ARCHIVE_TOKEN || cleanBundleTag === 'SB02'
        ? 'SBND-02'
        : /^SB(\d{2})$/.test(cleanBundleTag)
          ? `SBND-${cleanBundleTag.slice(2)}`
          : `SB1-${bundleTag}`;
  const bundleDigestHex = bytesToUpperHex(buf, digestOffset, 16);

  return {
    version: 1,
    flags,
    chestTheme,
    chestThemeName: SB1_CHEST_THEMES[chestTheme],
    archiveTier,
    archiveTierName: SB1_ARCHIVE_TIERS[archiveTier],
    entryCount,
    primarySquareRot,
    primarySqIdx,
    primarySq,
    primaryFileIdx,
    primaryRankIdx,
    primaryRotQuarter,
    primaryRotationDeg,
    milesMask,
    milesCount,
    bundleTag,
    cleanBundleTag,
    curatorCallsign,
    cleanCallsign,
    seasonSeed,
    totalUj,
    totalJoules: Math.round((totalUj / 1_000_000) * 100) / 100,
    stateFingerprint,
    issuedEpochMin,
    fountainBlockBytes,
    kBlocks,
    entries,
    squaresLabel: entries.map((e) => e.sq).join('·'),
    protocolsLabel: entries.map((e) => e.protocol).join('+'),
    bundleDigestHex,
    crc32: expectedCrc32,
    crc32Hex: expectedCrc32.toString(16).padStart(8, '0').toUpperCase(),
    catalogId,
    hasCuratorSeal,
    curatorPubHex,
  };
}

function isValidCardTokenCandidate(candidate: string): boolean {
  if (DIGICARD_TOKEN_RE.test(candidate)) return true;
  if (candidate.startsWith('WS1-')) return decodeWs1Payload(candidate) !== null;
  if (candidate.startsWith('VC1-')) return decodeVc1Payload(candidate) !== null;
  if (candidate.startsWith('WB1-')) return decodeWb1Payload(candidate) !== null;
  if (candidate.startsWith('SP1-')) return decodeSp1Payload(candidate) !== null;
  if (candidate.startsWith('MP1-')) return decodeMp1Payload(candidate) !== null;
  if (candidate.startsWith('DM1-')) return decodeDm1Payload(candidate) !== null;
  if (candidate.startsWith('PV1-')) return decodePv1Payload(candidate) !== null;
  if (candidate.startsWith('PV2-')) return decodePv2Payload(candidate) !== null;
  if (candidate.startsWith('TR1-')) return decodeTr1Payload(candidate) !== null;
  if (candidate.startsWith('RP1-')) return decodeRp1Payload(candidate) !== null;
  if (candidate.startsWith('AT1-')) return decodeAt1Payload(candidate) !== null;
  if (candidate.startsWith('SB1-')) return decodeSb1Payload(candidate) !== null;
  return false;
}

function toSafeInt(value: unknown, fallback: number): number {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(num) ? Math.trunc(num) : fallback;
}

/** Extract a valid IM1-, IM2-, WS1-, or VC1- Sovereign token from a raw string or JSON wrapper. */
export function extractDigiCardToken(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (isValidCardTokenCandidate(trimmed)) return trimmed;
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      for (const field of [
        'im2_token',
        'im1_token',
        'ws1_token',
        'vc1_token',
        'wb1_token',
        'sp1_token',
        'mp1_token',
        'dm1_token',
        'pv1_token',
        'pv2_token',
        'tr1_token',
        'rp1_token',
        'at1_token',
        'sb1_token',
        'sb1_code',
        'sb1',
        'sb',
        'at1_code',
        'at1',
        'at',
        'rp1_code',
        'rp1',
        'rp',
        'tr1_code',
        'tr1',
        'tr',
        'pv2_code',
        'pv2',
        'pv_code',
        'pv1',
        'pv',
        'dm_code',
        'dm1',
        'dm',
        'mp_code',
        'mp1',
        'mp',
        'sp_code',
        'sp1',
        'sp',
        'wb_code',
        'wb1',
        'vc_code',
        'vc',
        'ws_code',
        'ws',
        'token',
        'card',
        'cardToken',
      ]) {
        const candidate = parsed[field];
        if (typeof candidate === 'string' && isValidCardTokenCandidate(candidate.trim())) {
          return candidate.trim();
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

/** Decode an IM1-, IM2-, WS1- Vinyl LP, or VC1- VoxelCamp Blueprint token into live Cross-Mile summary stats. */
export function decodeDigiCardSummary(rawToken: string | null | undefined): SovereignCardSummary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token) return null;

  if (token.startsWith('SB1-')) {
    const sb1 = decodeSb1Payload(token);
    if (!sb1) return null;
    const sb1Summary: VoxelCampSb1Summary = { token, ...sb1 };
    const rank: VoxelCampSovereignRank =
      sb1.milesCount >= 5 || sb1.archiveTier >= 1 || sb1.entryCount >= 5
        ? 'Sovereign Architect'
        : sb1.entryCount >= 3
          ? 'Meister Polymath'
          : 'Kruzhok Inventor';
    return {
      token,
      format: 'SB1',
      origin: 'voxelcamp',
      uid: sb1.cleanCallsign,
      elo: 1600 + sb1.entryCount * 20,
      wins: sb1.entryCount,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: sb1.entryCount,
      stage: Math.min(5, Math.max(1, sb1.milesCount)),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: sb1.catalogId,
      vcBiome: 'Polymath Citadel',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, sb1.entryCount + sb1.milesCount),
      vcVivaPassed: true,
      vcShadowboxPassed: sb1.entryCount >= 3,
      vcJoulesUj: sb1.totalUj,
      vcVoxelCount: sb1.entryCount,
      vcDesignSeed: sb1.seasonSeed,
      sb1Summary,
    };
  }

  if (token.startsWith('AT1-')) {
    const at1 = decodeAt1Payload(token);
    if (!at1) return null;
    const at1Summary: VoxelCampAt1Summary = { token, ...at1 };
    const rank: VoxelCampSovereignRank =
      at1.milesCount >= 5 || at1.laureateRank >= 1 ? 'Sovereign Architect' : 'Meister Polymath';
    return {
      token,
      format: 'AT1',
      origin: 'voxelcamp',
      uid: at1.cleanCallsign,
      elo: at1.eloAfter,
      wins: at1.matchesWon,
      losses: Math.max(0, at1.matchesPlayed - at1.matchesWon),
      captures: 0,
      promotions: 0,
      verses: at1.matchesPlayed,
      stage: Math.min(5, Math.max(1, at1.milesCount)),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: at1.catalogId,
      vcBiome: 'Polymath Citadel',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, at1.proofDepth + at1.milesCount),
      vcVivaPassed: true,
      vcShadowboxPassed: true,
      vcJoulesUj: at1.totalUj,
      vcVoxelCount: at1.proofDepth + 1,
      vcDesignSeed: at1.issuedEpochMin,
      at1Summary,
    };
  }

  if (token.startsWith('RP1-')) {
    const rp1 = decodeRp1Payload(token);
    if (!rp1) return null;
    const rp1Summary: VoxelCampRp1Summary = { token, ...rp1 };
    const rank: VoxelCampSovereignRank =
      rp1.milesCount >= 5 || rp1.totalFrames >= 1000
        ? 'Sovereign Architect'
        : rp1.actorCount >= 2 || rp1.rleCount >= 8
          ? 'Meister Polymath'
          : 'Kruzhok Inventor';
    return {
      token,
      format: 'RP1',
      origin: 'voxelcamp',
      uid: rp1.cleanReplay,
      elo: 1200 + rp1.peakComboOrSpeed,
      wins: rp1.scoreA,
      losses: rp1.scoreB,
      captures: 0,
      promotions: 0,
      verses: rp1.rleCount,
      stage: Math.min(5, Math.max(1, rp1.milesCount)),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: rp1.catalogId,
      vcBiome: 'Signal Foundry',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, rp1.rleCount),
      vcVivaPassed: true,
      vcShadowboxPassed: rp1.actorCount >= 2,
      vcJoulesUj: rp1.totalUj,
      vcVoxelCount: rp1.rleCount,
      vcDesignSeed: rp1.simSeed,
      rp1Summary,
    };
  }

  if (token.startsWith('TR1-')) {
    const tr1 = decodeTr1Payload(token);
    if (!tr1) return null;
    const tr1Summary: VoxelCampTr1Summary = { token, ...tr1 };
    const rank: VoxelCampSovereignRank =
      tr1.entrantCount === 8 || tr1.milesCount >= 5 ? 'Sovereign Architect' : 'Meister Polymath';
    return {
      token,
      format: 'TR1',
      origin: 'voxelcamp',
      uid: tr1.cleanTourney,
      elo: tr1.championEloAfter,
      wins: tr1.entrantCount === 8 ? 3 : 2,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: tr1.matchCount,
      stage: Math.min(5, Math.max(1, tr1.milesCount)),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: tr1.catalogId,
      vcBiome: 'Polymath Citadel',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, tr1.entrantCount + tr1.milesCount),
      vcVivaPassed: true,
      vcShadowboxPassed: tr1.entrantCount >= 4,
      vcJoulesUj: tr1.totalBoutUj,
      vcVoxelCount: tr1.entrantCount,
      vcDesignSeed: tr1.masterSeed,
      tr1Summary,
    };
  }

  if (token.startsWith('PV2-')) {
    const pv2 = decodePv2Payload(token);
    if (!pv2) return null;
    const pv2Summary: VoxelCampPv2Summary = { token, ...pv2 };
    const rank: VoxelCampSovereignRank =
      pv2.memberCount >= 4 || (pv2.milesCount >= 5 && pv2.hasDm1)
        ? 'Sovereign Architect'
        : pv2.memberCount >= 3 || pv2.milesCount >= 4
          ? 'Meister Polymath'
          : 'Kruzhok Inventor';
    return {
      token,
      format: 'PV2',
      origin: 'voxelcamp',
      uid: pv2.cleanGuild,
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, pv2.memberCount + pv2.milesCount),
      stage: Math.min(5, Math.max(1, pv2.milesCount)),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: pv2.catalogId,
      vcBiome: 'Polymath Citadel',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, pv2.memberCount + pv2.milesCount),
      vcVivaPassed: pv2.milesCount >= 3,
      vcShadowboxPassed: pv2.hasDm1 || pv2.memberCount >= 3,
      vcJoulesUj: pv2.totalConvoyUj,
      vcVoxelCount: pv2.memberCount,
      pv2Summary,
    };
  }

  if (token.startsWith('PV1-')) {
    const pv = decodePv1Payload(token);
    if (!pv) return null;
    const pvSummary: VoxelCampPv1Summary = { token, ...pv };
    const rank: VoxelCampSovereignRank =
      pv.slotCount >= 6 && pv.milesCount >= 5
        ? 'Sovereign Architect'
        : pv.slotCount >= 4 || pv.milesCount >= 3
          ? 'Meister Polymath'
          : pv.slotCount >= 2
            ? 'Kruzhok Inventor'
            : 'Wayfarer Apprentice';
    return {
      token,
      format: 'PV1',
      origin: 'voxelcamp',
      uid: pv.cleanHolder,
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, pv.slotCount + pv.milesCount),
      stage: Math.min(5, Math.max(1, pv.journeyStage || pv.milesCount)),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: pv.catalogId,
      vcBiome: 'Polymath Citadel',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, pv.slotCount),
      vcVivaPassed: pv.milesCount >= 3,
      vcShadowboxPassed: pv.slotCount >= 5,
      vcJoulesUj: pv.totalUj,
      vcVoxelCount: pv.slotCount,
      pv1Summary: pvSummary,
    };
  }

  if (token.startsWith('DM1-')) {
    const dm = decodeDm1Payload(token);
    if (!dm) return null;
    const dmSummary: VoxelCampDm1Summary = { token, ...dm };
    const distinctProtocols = new Set(dm.entries.map((e) => e.childProtocol)).size;
    const rank: VoxelCampSovereignRank =
      dm.occupiedCount >= 4 && distinctProtocols >= 3
        ? 'Sovereign Architect'
        : dm.occupiedCount >= 3
          ? 'Meister Polymath'
          : dm.occupiedCount >= 1
            ? 'Kruzhok Inventor'
            : 'Wayfarer Apprentice';
    return {
      token,
      format: 'DM1',
      origin: 'voxelcamp',
      uid: dm.cleanTitle,
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, dm.occupiedCount),
      stage: Math.min(5, Math.max(1, dm.occupiedCount)),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: dm.catalogId,
      vcBiome: 'Polymath Citadel',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, dm.occupiedCount),
      vcVivaPassed: dm.occupiedCount > 0,
      vcShadowboxPassed: distinctProtocols >= 2,
      vcVoxelCount: dm.occupiedCount,
      dm1Summary: dmSummary,
    };
  }

  if (token.startsWith('MP1-')) {
    const mp = decodeMp1Payload(token);
    if (!mp) return null;
    const mpSummary: VoxelCampMp1Summary = { token, ...mp };
    const rank: VoxelCampSovereignRank =
      mp.peerReproduced && mp.vivaVerified && mp.rSquaredBp >= 9900
        ? 'Sovereign Architect'
        : mp.peerReproduced || mp.vivaVerified
          ? 'Meister Polymath'
          : mp.nTrials >= 8
            ? 'Kruzhok Inventor'
            : 'Wayfarer Apprentice';
    return {
      token,
      format: 'MP1',
      origin: 'voxelcamp',
      uid: mp.authorTag,
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, mp.peerCohorts + (mp.peerReproduced ? 1 : 0) + (mp.vivaVerified ? 1 : 0)),
      stage: Math.min(5, Math.max(1, mp.synthesizedCount + (mp.vivaVerified ? 1 : 0))),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: mp.catalogId,
      vcBiome: 'Archive Conservatory',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, mp.nTrials),
      vcVivaPassed: mp.vivaVerified,
      vcShadowboxPassed: mp.peerReproduced,
      vcVoxelCount: mp.nTrials,
      vcDesignSeed: mp.vc1Seed,
      mp1Summary: mpSummary,
    };
  }

  if (token.startsWith('SP1-')) {
    const sp = decodeSp1Payload(token);
    if (!sp) return null;
    const spSummary: VoxelCampSp1Summary = { token, ...sp };
    const rank: VoxelCampSovereignRank =
      sp.synthesizedCount >= 4 && sp.hasMounted
        ? 'Sovereign Architect'
        : sp.synthesizedCount >= 2 || sp.slotCount >= 4
          ? 'Meister Polymath'
          : sp.hasMounted || sp.slotCount >= 1
            ? 'Kruzhok Inventor'
            : 'Wayfarer Apprentice';
    return {
      token,
      format: 'SP1',
      origin: 'voxelcamp',
      uid: token.slice(4, 12),
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, sp.totalVials + sp.synthesizedCount),
      stage: Math.min(5, Math.max(1, sp.synthesizedCount + (sp.hasMounted ? 1 : 0))),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: sp.catalogId,
      vcBiome: 'Archive Conservatory',
      vcSovereignRank: rank,
      vcMasteredCount: sp.totalVials,
      vcVivaPassed: sp.hasMounted,
      vcShadowboxPassed: sp.synthesizedCount > 0,
      vcVoxelCount: sp.totalVials,
      sp1Summary: spSummary,
      sp1MountedLabel: sp.mounted?.label ?? sp.slots[0]?.label ?? 'Cryo-Specimen Caddy',
    };
  }

  if (token.startsWith('WB1-')) {
    const wb = decodeWb1Payload(token);
    if (!wb) return null;
    const rank: VoxelCampSovereignRank =
      wb.bondCount >= 6 ? 'Meister Polymath' : wb.cellCount >= 3 ? 'Kruzhok Inventor' : 'Wayfarer Apprentice';
    return {
      token,
      format: 'WB1',
      origin: 'voxelcamp',
      uid: token.slice(4, 12),
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, wb.bondCount || wb.cellCount),
      stage: Math.min(5, Math.max(1, Math.ceil(wb.cellCount / 4))),
      rarity: rank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: wb.catalogId,
      vcBiome: 'Polymath Citadel',
      vcSovereignRank: rank,
      vcMasteredCount: Math.min(12, wb.cellCount),
      vcVivaPassed: wb.bondCount > 0,
      vcShadowboxPassed: wb.cellCount >= 6,
      vcVoxelCount: wb.cellCount,
      wb1Cells: wb.cells,
      wb1Bonds: wb.bonds,
      wb1BondCount: wb.bondCount,
    };
  }

  if (token.startsWith('VC1-')) {
    const vc = decodeVc1Payload(token);
    if (!vc) return null;
    return {
      token,
      format: 'VC1',
      origin: 'voxelcamp',
      uid: token.slice(4, 12),
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, vc.masteredCount + (vc.vivaPassed ? 1 : 0)),
      stage: Math.min(5, Math.max(1, Math.ceil((vc.expeditionIdx + 1) / 3))),
      rarity: vc.sovereignRank,
      hasChessFeats: false,
      hasVoxelCampFeats: true,
      vcCatalogId: vc.catalogId,
      vcBiome: vc.biomeLabel,
      vcSovereignRank: vc.sovereignRank,
      vcMasteredCount: vc.masteredCount,
      vcVivaPassed: vc.vivaPassed,
      vcShadowboxPassed: vc.shadowboxPassed,
      vcJoulesUj: vc.joulesUj,
      vcLatencyTicks: vc.latencyTicks,
      vcVoxelCount: vc.voxelCount,
      vcDesignSeed: vc.designSeed,
      vcOps: vc.ops,
    };
  }

  if (token.startsWith('WS1-')) {
    const ws = decodeWs1Payload(token);
    if (!ws) return null;
    return {
      token,
      format: 'WS1',
      uid: token.slice(4, 12),
      elo: 1200,
      wins: 0,
      losses: 0,
      captures: 0,
      promotions: 0,
      verses: Math.max(1, ws.eventCount),
      stage: Math.min(5, Math.max(1, Math.floor(ws.milesX100 / 30))),
      rarity: 'Resonant',
      hasChessFeats: false,
      hasWaysongFeats: true,
      waysongTransit: ws.transitLabel,
      waysongMiles: ws.miles,
      waysongScore: ws.score,
    };
  }

  if (token.startsWith('IM1-')) {
    return {
      token,
      format: 'IM1',
      uid: token.slice(4, 16),
      elo: 1200,
      wins: 1,
      losses: 0,
      captures: 1,
      promotions: 0,
      verses: 0,
      stage: 1,
      rarity: 'Tempered',
      hasChessFeats: true,
    };
  }

  if (token.startsWith('IM2-')) {
    const body = token.slice(4);
    const parts = body.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1] || !/^[A-Za-z0-9_-]+$/.test(parts[1])) {
      return null;
    }
    const jsonText = decodeBase64UrlUtf8(parts[0]);
    if (!jsonText) return null;
    try {
      const parsed = JSON.parse(jsonText) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const p = parsed as Record<string, unknown>;
      const elo = toSafeInt(p.elo, 1200);
      const wins = Math.max(0, toSafeInt(p.w ?? p.wins, 0));
      const losses = Math.max(0, toSafeInt(p.l ?? p.losses, 0));
      const captures = Math.max(0, toSafeInt(p.captures ?? p.caps, 0));
      const promotions = Math.max(0, toSafeInt(p.promotions ?? p.promos, 0));
      const verses = Math.max(0, toSafeInt(p.verses, 0));
      const stage = Math.max(1, toSafeInt(p.stage, 1));
      const rawOrigin = typeof p.origin === 'string' ? p.origin.trim().toLowerCase() : '';
      const hasChessFeats = Boolean(
        captures > 0 || promotions > 0 || wins > 0 || elo !== 1200 || rawOrigin === 'chessfighter',
      );
      const uid =
        typeof p.uid === 'string' && p.uid.trim()
          ? p.uid.trim()
          : typeof p.id === 'string' && p.id.trim()
            ? p.id.trim()
            : parts[0].slice(0, 12);
      const rarity =
        typeof p.rarity === 'string' && p.rarity.trim()
          ? p.rarity.trim()
          : hasChessFeats
            ? 'Tempered'
            : 'Common';

      return {
        token,
        format: 'IM2',
        uid,
        elo,
        wins,
        losses,
        captures,
        promotions,
        verses,
        stage,
        rarity,
        hasChessFeats,
      };
    } catch {
      return null;
    }
  }

  return null;
}

export const decodeSovereignDigiCard = decodeDigiCardSummary;

/** Decode a CRC-8-verified WS1- Waysong Pressed Vinyl LP token completely offline in browser memory. */
export function decodeWaysongLpToken(
  rawToken: string | null | undefined,
): (DecodedWs1 & { token: string }) | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('WS1-')) return null;
  const ws = decodeWs1Payload(token);
  return ws ? { token, ...ws } : null;
}

/** Decode a CRC-8-verified VC1- VoxelCamp Mastery & Blueprint token completely offline in browser memory. */
export function decodeVoxelCampVc1Token(
  rawToken: string | null | undefined,
): VoxelCampVc1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('VC1-')) return null;
  const vc = decodeVc1Payload(token);
  return vc ? { token, ...vc } : null;
}

/** Decode a CRC-8-verified WB1- VoxelCamp 3D Collaborative Workbench token completely offline in browser memory. */
export function decodeVoxelCampWb1Token(
  rawToken: string | null | undefined,
): VoxelCampWb1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('WB1-')) return null;
  const wb = decodeWb1Payload(token);
  return wb ? { token, ...wb } : null;
}

/** Decode an IEEE-CRC-32-verified SP1- VoxelCamp Cryo-Specimen token completely offline in browser memory. */
export function decodeSp1Token(
  rawToken: string | null | undefined,
): VoxelCampSp1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('SP1-')) return null;
  const sp = decodeSp1Payload(token);
  return sp ? { token, ...sp } : null;
}

export const decodeVoxelCampSp1Token = decodeSp1Token;

/** Decode an IEEE-CRC-32-verified 28-byte MP1- Peer Manuscript token completely offline in browser memory. */
export function decodeMp1ManuscriptToken(
  rawToken: string | null | undefined,
): VoxelCampMp1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('MP1-')) return null;
  const mp = decodeMp1Payload(token);
  return mp ? { token, ...mp } : null;
}

export const decodeMp1Token = decodeMp1ManuscriptToken;
export const decodeVoxelCampMp1Token = decodeMp1ManuscriptToken;

/** Decode an IEEE-CRC-32-verified DM1- 4×4 Tabletop Diorama token completely offline in browser memory. */
export function decodeDm1DioramaToken(
  rawToken: string | null | undefined,
): VoxelCampDm1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('DM1-')) return null;
  const dm = decodeDm1Payload(token);
  return dm ? { token, ...dm } : null;
}

export const decodeDm1Token = decodeDm1DioramaToken;
export const decodeVoxelCampDm1Token = decodeDm1DioramaToken;

/** Decode an IEEE-CRC-32-verified PV1- 5-Mile Sovereign Passport token completely offline in browser memory. */
export function decodePv1PassportToken(
  rawToken: string | null | undefined,
): VoxelCampPv1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('PV1-')) return null;
  const pv = decodePv1Payload(token);
  return pv ? { token, ...pv } : null;
}

export const decodePv1Token = decodePv1PassportToken;
export const decodeVoxelCampPv1Token = decodePv1PassportToken;

/** Decode a FIPS 180-4 SHA-256 & IEEE-CRC-32-verified PV2- Multi-Player Guild Convoy Charter token completely offline in browser memory. */
export function decodePv2ConvoyToken(
  rawToken: string | null | undefined,
): VoxelCampPv2Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('PV2-')) return null;
  const pv2 = decodePv2Payload(token);
  return pv2 ? { token, ...pv2 } : null;
}

export const decodePv2Token = decodePv2ConvoyToken;
export const decodeVoxelCampPv2Token = decodePv2ConvoyToken;

/** Decode a FIPS 180-4 SHA-256 & IEEE-CRC-32-verified TR1- Deterministic Tournament & Guild Regatta Bracket token completely offline in browser memory. */
export function decodeTr1BracketToken(
  rawToken: string | null | undefined,
): VoxelCampTr1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('TR1-')) return null;
  const tr1 = decodeTr1Payload(token);
  return tr1 ? { token, ...tr1 } : null;
}

export const decodeTr1Token = decodeTr1BracketToken;
export const decodeVoxelCampTr1Token = decodeTr1BracketToken;

/** Decode a FIPS 180-4 SHA-256 & IEEE-CRC-32-verified RP1- Bit-Exact Match & Verse Duel Replay Cartridge token completely offline in browser memory. */
export function decodeRp1ReplayToken(
  rawToken: string | null | undefined,
): VoxelCampRp1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('RP1-')) return null;
  const rp1 = decodeRp1Payload(token);
  return rp1 ? { token, ...rp1 } : null;
}

export const decodeRp1Token = decodeRp1ReplayToken;
export const decodeVoxelCampRp1Token = decodeRp1ReplayToken;

/** Decode an IEEE-CRC-32-verified CFS1- Zero-Server Air-Gap WebRTC Peer-to-Peer Stage Handshake token completely offline in browser memory. */
export function decodeCfs1SignalToken(
  rawToken: string | null | undefined,
): Cfs1SignalSummary | null {
  if (!rawToken) return null;
  let candidate = rawToken.trim();
  if (candidate.startsWith('{')) {
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>;
      for (const k of ['cfs1_token', 'cfs1', 'signal', 'token', 'im']) {
        if (typeof parsed[k] === 'string' && (parsed[k] as string).trim().startsWith('CFS1-')) {
          candidate = (parsed[k] as string).trim();
          break;
        }
      }
    } catch {
      return null;
    }
  }
  if (!candidate.startsWith('CFS1-')) return null;
  const cfs1 = decodeCfs1Payload(candidate);
  return cfs1 ? { token: candidate, ...cfs1 } : null;
}

export const decodeCfs1Token = decodeCfs1SignalToken;

/** Decode a SHA-256-128 Merkle & IEEE-CRC-32-verified AT1- Sovereign Season Merkle Attestation token completely offline in browser memory. */
export function decodeAt1AttestationToken(
  rawToken: string | null | undefined,
): VoxelCampAt1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('AT1-')) return null;
  const at1 = decodeAt1Payload(token);
  return at1 ? { token, ...at1 } : null;
}

export const decodeAt1Token = decodeAt1AttestationToken;
export const decodeVoxelCampAt1Token = decodeAt1AttestationToken;

/** Decode a SHA-256-128 Manifest & IEEE-CRC-32-verified `SB1-...` Sovereign Season Bundle token completely offline in browser memory. */
export function decodeSb1BundleToken(
  rawToken: string | null | undefined,
): VoxelCampSb1Summary | null {
  const token = extractDigiCardToken(rawToken);
  if (!token || !token.startsWith('SB1-')) return null;
  const sb1 = decodeSb1Payload(token);
  return sb1 ? { token, ...sb1 } : null;
}

export const decodeSb1Token = decodeSb1BundleToken;
export const decodeVoxelCampSb1Token = decodeSb1BundleToken;
export const verifySb1Token = decodeSb1BundleToken;

function popcount32(x: number): number {
  let v = x >>> 0;
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function nextLubyPrng(stateObj: { s: number }): number {
  let z = (stateObj.s + 0x9e3779b9) >>> 0;
  stateObj.s = z;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  return (z ^ (z >>> 16)) >>> 0;
}

function deriveLubyRepairMask(
  transferId: number,
  seq: number,
  kBlocks: number,
  usedMasks?: Set<number>,
  colCounts?: number[],
): number {
  if (kBlocks <= 1) return 1;
  const maxDegree = Math.min(5, kBlocks);
  const state = {
    s: ((transferId >>> 0) ^ Math.imul((seq + 1) >>> 0, 0x85ebca6b) ^ 0x53424631) >>> 0,
  };

  for (let attempt = 0; attempt < 32; attempt++) {
    const r = nextLubyPrng(state) % 100;
    let degree = 2;
    if (maxDegree >= 3 && r >= 10) degree = 3;
    if (maxDegree >= 4 && r >= 25) degree = 4;
    if (maxDegree >= 5 && r >= 42) degree = 5;
    degree = Math.min(maxDegree, Math.max(2, degree));

    let mask = 0;
    let chosen = 0;
    if (Array.isArray(colCounts) && colCounts.length === kBlocks) {
      const ranked = Array.from({ length: kBlocks }, (_, b) => b).sort((a, b) => {
        if (colCounts[a] !== colCounts[b]) return colCounts[a] - colCounts[b];
        return ((a + seq + (transferId & 0xff)) % kBlocks) - ((b + seq + (transferId & 0xff)) % kBlocks);
      });
      const seedCount = Math.min(degree >= 4 ? 2 : 1, kBlocks);
      for (let s = 0; s < seedCount; s++) {
        const bit = ranked[(s + attempt) % kBlocks];
        const flag = (1 << bit) >>> 0;
        if ((mask & flag) === 0) {
          mask = (mask | flag) >>> 0;
          chosen++;
        }
      }
    }
    let guard = 0;
    while (chosen < degree && guard < 128) {
      guard++;
      const bit = nextLubyPrng(state) % kBlocks;
      const bitFlag = (1 << bit) >>> 0;
      if ((mask & bitFlag) === 0) {
        mask = (mask | bitFlag) >>> 0;
        chosen++;
      }
    }
    if (popcount32(mask) >= 2 && (!usedMasks || !usedMasks.has(mask) || attempt >= 24)) {
      if (usedMasks) usedMasks.add(mask);
      if (Array.isArray(colCounts)) {
        for (let b = 0; b < kBlocks; b++) {
          if (((mask >>> b) & 1) !== 0) colCounts[b]++;
        }
      }
      return mask >>> 0;
    }
  }
  return 0x03 >>> 0;
}

/** Parse and IEEE-CRC-32-verify a single `SBF1-<base64url_nopad(frame_bytes)>` optical fountain droplet (`16B` LE header `<BBHHHII>` + `xorChunk` + `4B` CRC-32). */
export function parseSbf1Frame(rawFrameToken: string | null | undefined): Sbf1ParsedDroplet | null {
  if (!rawFrameToken) return null;
  const clean = String(rawFrameToken).trim();
  if (!clean.startsWith('SBF1-')) return null;
  const b64 = clean.slice(5);
  if (!b64) return null;
  const buf = decodeBase64UrlBytes(b64);
  if (!buf || buf.byteLength < 28 || encodeBase64UrlBytes(buf) !== b64) return null;

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const expectedCrc = computeIeeeCrc32(buf, buf.byteLength - 4);
  const gotCrc = dv.getUint32(buf.byteLength - 4, true) >>> 0;
  if (gotCrc !== expectedCrc) return null;

  const version = buf[0];
  if (version !== 1) return null;
  const kBlocks = buf[1];
  if (kBlocks < 1 || kBlocks > 32) return null;
  const seq = dv.getUint16(2, true);
  const totalLen = dv.getUint16(4, true);
  const blockSize = dv.getUint16(6, true);
  if (blockSize < 16 || blockSize > 512) return null;
  if (buf.byteLength !== 16 + blockSize + 4) return null;
  if (totalLen < 16 || totalLen > kBlocks * blockSize) return null;

  const transferId = dv.getUint32(8, true) >>> 0;
  const transferIdHex = `0x${transferId.toString(16).toUpperCase().padStart(8, '0')}`;
  const blockMask = dv.getUint32(12, true) >>> 0;
  const validMaskLimit = kBlocks === 32 ? 0xffffffff : (((1 << kBlocks) - 1) >>> 0);
  if (blockMask === 0 || (blockMask & ~validMaskLimit) !== 0) return null;

  const degree = popcount32(blockMask);
  const xorChunk = new Uint8Array(buf.subarray(16, 16 + blockSize));
  const indices: number[] = [];
  for (let b = 0; b < kBlocks; b++) {
    if (((blockMask >>> b) & 1) !== 0) indices.push(b);
  }

  return {
    valid: true,
    envelope: 'SBF1',
    protocol: 'SBF1',
    version: 1,
    rawFrameToken: clean,
    byteLength: buf.byteLength,
    kBlocks,
    seq,
    isSystematic: seq < kBlocks && degree === 1,
    degree,
    blockMask,
    blockMaskHex: `0x${blockMask.toString(16).toUpperCase().padStart(8, '0')}`,
    blockIndices: Object.freeze(indices),
    totalLen,
    blockSize,
    transferId,
    transferIdHex,
    xorChunk,
    crc32Hex: gotCrc.toString(16).toUpperCase().padStart(8, '0'),
  };
}

/**
 * Slice any verified `SB1-...` token (including optional `.curator_sig`) into `K` (`1..32`) zero-padded
 * source blocks plus `repairFrames` deterministic Luby/XOR GF(2) fountain droplets (`SBF1-<base64url>`),
 * matching `@inspiredmile/sdk v2.8.0` bit-for-bit.
 */
export function encodeSbf1FountainFrames(
  rawSb1Token: string | null | undefined,
  options: { blockSize?: number; repairFrames?: number } = {},
): Sbf1EncodedFountainStream | null {
  const verified = decodeSb1BundleToken(rawSb1Token);
  if (!verified) return null;
  const utf8Bytes = new TextEncoder().encode(verified.token);
  const totalLen = utf8Bytes.byteLength;
  const blockSize = Math.min(256, Math.max(32, Math.trunc(options.blockSize ?? 96)));
  const kBlocks = Math.ceil(totalLen / blockSize);
  if (kBlocks < 1 || kBlocks > 32) return null;

  const repairFrames = Math.min(128, Math.max(0, Math.trunc(options.repairFrames ?? 8)));
  const hash32 = computeSha256Bytes(new Uint8Array(0), utf8Bytes);
  const transferId = new DataView(hash32.buffer, hash32.byteOffset, 4).getUint32(0, true) >>> 0;
  const transferIdHex = `0x${transferId.toString(16).toUpperCase().padStart(8, '0')}`;

  const sourceBlocks: Uint8Array[] = [];
  for (let b = 0; b < kBlocks; b++) {
    const chunk = new Uint8Array(blockSize);
    const start = b * blockSize;
    const end = Math.min(totalLen, start + blockSize);
    if (end > start) chunk.set(utf8Bytes.subarray(start, end), 0);
    sourceBlocks.push(chunk);
  }

  const totalFrames = kBlocks + repairFrames;
  const frames: string[] = [];
  const droplets: Sbf1ParsedDroplet[] = [];
  const usedMasks = new Set<number>();
  const colCounts = new Array<number>(kBlocks).fill(0);

  for (let seq = 0; seq < totalFrames; seq++) {
    let blockMask: number;
    const xorChunk = new Uint8Array(blockSize);
    if (seq < kBlocks) {
      blockMask = (1 << seq) >>> 0;
      xorChunk.set(sourceBlocks[seq], 0);
      usedMasks.add(blockMask);
      colCounts[seq]++;
    } else {
      blockMask = deriveLubyRepairMask(transferId, seq, kBlocks, usedMasks, colCounts);
      for (let b = 0; b < kBlocks; b++) {
        if (((blockMask >>> b) & 1) !== 0) {
          const src = sourceBlocks[b];
          for (let j = 0; j < blockSize; j++) {
            xorChunk[j] ^= src[j];
          }
        }
      }
    }

    const frameBuf = new Uint8Array(16 + blockSize + 4);
    const dv = new DataView(frameBuf.buffer);
    frameBuf[0] = 1;
    frameBuf[1] = kBlocks & 0xff;
    dv.setUint16(2, seq & 0xffff, true);
    dv.setUint16(4, totalLen & 0xffff, true);
    dv.setUint16(6, blockSize & 0xffff, true);
    dv.setUint32(8, transferId >>> 0, true);
    dv.setUint32(12, blockMask >>> 0, true);
    frameBuf.set(xorChunk, 16);
    const crc = computeIeeeCrc32(frameBuf, 16 + blockSize);
    dv.setUint32(16 + blockSize, crc >>> 0, true);

    const frameToken = `SBF1-${encodeBase64UrlBytes(frameBuf)}`;
    frames.push(frameToken);
    const parsed = parseSbf1Frame(frameToken);
    if (parsed) droplets.push(parsed);
  }

  return {
    valid: true,
    sb1Token: verified.token,
    bundleTag: verified.bundleTag,
    bundleDigestHex: verified.bundleDigestHex,
    totalLen,
    blockSize,
    kBlocks,
    repairFrames,
    totalFrames,
    transferId,
    transferIdHex,
    frames: Object.freeze(frames),
    droplets: Object.freeze(droplets),
  };
}

export const encodeSb1FountainFrames = encodeSbf1FountainFrames;

/**
 * Reconstruct an exact `SB1-...` token (including optional `.curator_sig`) from ANY `K` linearly
 * independent `SBF1-...` droplets via GF(2) Gaussian elimination — surviving 35–40% frame erasure!
 */
export function decodeSbf1FountainFrames(
  frameTokens: ReadonlyArray<string | Sbf1ParsedDroplet> | null | undefined,
): Sbf1FountainDecodeResult | null {
  if (!Array.isArray(frameTokens) || frameTokens.length === 0) return null;

  const validDroplets: Sbf1ParsedDroplet[] = [];
  for (let i = 0; i < frameTokens.length; i++) {
    const item = frameTokens[i];
    const parsed =
      typeof item === 'string'
        ? parseSbf1Frame(item)
        : item && typeof item === 'object' && item.valid
          ? item
          : null;
    if (parsed) validDroplets.push(parsed);
  }
  if (validDroplets.length === 0) return null;

  const head = validDroplets[0];
  const { kBlocks, totalLen, blockSize, transferId, transferIdHex } = head;
  const matchingDroplets = validDroplets.filter(
    (d) =>
      d.transferId === transferId &&
      d.kBlocks === kBlocks &&
      d.totalLen === totalLen &&
      d.blockSize === blockSize,
  );

  const pivots = new Array<{ mask: number; data: Uint8Array } | null>(kBlocks).fill(null);
  let rank = 0;
  let redundantFrames = 0;
  let usedFrames = 0;

  for (let i = 0; i < matchingDroplets.length; i++) {
    const d = matchingDroplets[i];
    let curMask = d.blockMask >>> 0;
    const curData = new Uint8Array(d.xorChunk);
    let inserted = false;

    for (let bit = 0; bit < kBlocks; bit++) {
      if (((curMask >>> bit) & 1) !== 0) {
        const piv = pivots[bit];
        if (piv) {
          curMask = (curMask ^ piv.mask) >>> 0;
          const pData = piv.data;
          for (let j = 0; j < blockSize; j++) {
            curData[j] ^= pData[j];
          }
        } else {
          pivots[bit] = { mask: curMask >>> 0, data: curData };
          rank++;
          inserted = true;
          break;
        }
      }
    }
    if (!inserted) redundantFrames++;
    usedFrames++;
    if (rank === kBlocks) break;
  }

  if (rank < kBlocks) return null;

  // Back-substitute from highest block index down to 0
  for (let bit = kBlocks - 1; bit >= 0; bit--) {
    const row = pivots[bit];
    if (!row) return null;
    for (let higher = bit + 1; higher < kBlocks; higher++) {
      const higherRow = pivots[higher];
      if (higherRow && ((row.mask >>> higher) & 1) !== 0) {
        const hData = higherRow.data;
        for (let j = 0; j < blockSize; j++) {
          row.data[j] ^= hData[j];
        }
        row.mask = (row.mask ^ higherRow.mask) >>> 0;
      }
    }
  }

  const fullBytes = new Uint8Array(kBlocks * blockSize);
  for (let b = 0; b < kBlocks; b++) {
    const row = pivots[b];
    if (!row) return null;
    fullBytes.set(row.data, b * blockSize);
  }
  const slicedBytes = fullBytes.subarray(0, totalLen);
  const sb1Token = new TextDecoder('utf-8', { fatal: false }).decode(slicedBytes);
  const bundle = decodeSb1BundleToken(sb1Token);
  if (!bundle) return null;

  return {
    valid: true,
    complete: true,
    token: bundle.token,
    sb1Token: bundle.token,
    bundle,
    decodedSb1: bundle,
    kBlocks,
    rank,
    missingRank: 0,
    blockSize,
    blockBytes: blockSize,
    totalLen,
    transferId,
    transferIdHex,
    receivedFrames: matchingDroplets.length,
    usedFrames,
    redundantFrames,
    solvedBlocks: rank,
    error: null,
  };
}

export const decodeSb1FountainFrames = decodeSbf1FountainFrames;

function parseCardFromQueryFragment(fragment: string | null | undefined): SovereignCardSummary | null {
  if (!fragment) return null;
  const direct = decodeDigiCardSummary(fragment);
  if (direct) return direct;
  const cleaned = fragment.trim().replace(/^[?#]/, '');
  if (!cleaned.includes('=')) return null;
  try {
    const params = new URLSearchParams(cleaned);
    for (const key of [
      'card',
      'sb1',
      'sb',
      'bundle',
      'vc',
      'wb1',
      'sp',
      'sp1',
      'mp',
      'mp1',
      'dm',
      'dm1',
      'at1',
      'at',
      'rp1',
      'rp',
      'tr1',
      'tr',
      'pv2',
      'pv',
      'pv1',
      'ws',
      'token',
    ]) {
      const parsed = decodeDigiCardSummary(params.get(key));
      if (parsed) return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

const CROSSMILE_SUPPORTED_LOCALES: ReadonlySet<string> = new Set([
  'en',
  'es',
  'fr',
  'de',
  'it',
  'pt',
  'pl',
  'ru',
  'ar',
  'hi',
  'zh',
  'ja',
  'ko',
  'vi',
  'th',
  'id',
]);

/** Normalize an optional UTF-8 player `alias` (`displayName`) to clean Unicode NFC (<= 32 code points, zero control/bidi chars). */
export function normalizeCrossMileAlias(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C]/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  return Array.from(cleaned).slice(0, 32).join('');
}

/** Resolve any active UTF-8 `?alias=<name>` or `#alias=<name>` from an explicit override or URL location. */
export function resolveActiveCrossMileAlias(
  aliasOverride?: string | null,
  locOverride?: { search?: string; hash?: string } | null,
): string | null {
  if (aliasOverride !== undefined) return normalizeCrossMileAlias(aliasOverride);
  const loc =
    locOverride !== undefined
      ? locOverride
      : typeof window !== 'undefined'
        ? window.location
        : null;
  if (!loc) return null;
  try {
    const sp = new URLSearchParams(loc.search ?? '');
    const hp = new URLSearchParams((loc.hash ?? '').replace(/^#/, ''));
    return normalizeCrossMileAlias(sp.get('alias') ?? hp.get('alias'));
  } catch {
    return null;
  }
}

export function formatCallsignWithAlias(callsign: string, alias?: string | null): string {
  const clean = normalizeCrossMileAlias(alias);
  return clean ? `${callsign} (${clean})` : callsign;
}

export function formatRp1CallsignsWithAlias(
  rp1: Pick<DecodedRp1, 'callsignsLabel' | 'actors'>,
  alias?: string | null,
): string {
  const clean = normalizeCrossMileAlias(alias);
  if (!clean || !rp1.actors.length) return rp1.callsignsLabel;
  if (rp1.actors.length === 1) {
    return `${rp1.actors[0].cleanCallsign} (${clean})`;
  }
  const winIdx = rp1.actors.findIndex((a) => a.isWinner);
  const targetIdx = winIdx >= 0 ? winIdx : 0;
  return rp1.actors
    .map((a, idx) => (idx === targetIdx ? `${a.cleanCallsign} (${clean})` : a.cleanCallsign))
    .join(' vs ');
}

/** Resolve any active non-English locale (`es`, `fr`, ..., `ar`, `ja`, etc.) for Cross-Mile sister-site links. */
export function resolveCrossMileLocale(
  langOverride?: string | null,
  locOverride?: { search?: string; hash?: string; pathname?: string } | null,
): string | null {
  const pick = (raw: string | null | undefined): string | null => {
    if (!raw) return null;
    const base = raw.trim().toLowerCase().split(/[-_]/)[0];
    return CROSSMILE_SUPPORTED_LOCALES.has(base) && base !== 'en' ? base : null;
  };
  if (langOverride !== undefined) return pick(langOverride);

  const loc =
    locOverride !== undefined
      ? locOverride
      : typeof window !== 'undefined'
        ? window.location
        : null;
  if (loc) {
    const path = loc.pathname ?? '';
    if (path !== '/battle' && !path.startsWith('/battle/')) {
      try {
        const sp = new URLSearchParams(loc.search ?? '');
        const hp = new URLSearchParams((loc.hash ?? '').replace(/^#/, ''));
        const rawUrlLang = sp.get('lang') ?? hp.get('lang');
        if (rawUrlLang) {
          const base = rawUrlLang.trim().toLowerCase().split(/[-_]/)[0];
          if (CROSSMILE_SUPPORTED_LOCALES.has(base)) {
            return base === 'en' ? null : base;
          }
        }
      } catch {
        /* ignore URL parse errors */
      }
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage?.getItem('inspired-mile-locale');
      if (stored) {
        const base = stored.trim().toLowerCase().split(/[-_]/)[0];
        if (CROSSMILE_SUPPORTED_LOCALES.has(base)) return base === 'en' ? null : base;
      }
    } catch {
      /* ignore storage access errors */
    }
    if (typeof document !== 'undefined' && document.documentElement?.lang) {
      const fromDoc = pick(document.documentElement.lang);
      if (fromDoc) return fromDoc;
    }
  }
  return null;
}

/** Append `?lang=<code>` (before any `#hash`) to sister Inspired Mile URLs when the active locale is non-English. */
export function appendSisterMileLang(
  url: string,
  langOverride?: string | null,
  locOverride?: { search?: string; hash?: string; pathname?: string } | null,
): string {
  const lang = resolveCrossMileLocale(langOverride, locOverride);
  if (!lang || !url) return url;
  const hashIdx = url.indexOf('#');
  const beforeHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const hashPart = hashIdx >= 0 ? url.slice(hashIdx) : '';
  if (/[?&]lang=/i.test(beforeHash)) return url;
  const sep = beforeHash.includes('?') ? '&' : '?';
  return `${beforeHash}${sep}lang=${encodeURIComponent(lang)}${hashPart}`;
}

/**
 * Pure, zero-network, side-effect-free parser for IM1-, IM2-, WS1-, or VC1- tokens
 * or URL `(search, hash)` strings (`?vc=VC1-...`, `#vc=VC1-...`, `?card=VC1-...`, `#card=VC1-...`).
 */
export function parseStoryCardContext(
  searchOrRaw?: string | null,
  hash?: string | null,
): SovereignCardSummary | null {
  const parsed = parseCardFromQueryFragment(searchOrRaw) ?? parseCardFromQueryFragment(hash);
  if (!parsed) return null;
  const alias =
    resolveActiveCrossMileAlias(undefined, {
      search: searchOrRaw && !searchOrRaw.startsWith('#') && searchOrRaw.includes('=') ? searchOrRaw : '',
      hash: hash ?? (searchOrRaw?.startsWith('#') ? searchOrRaw : ''),
    });
  if (!alias) return parsed;
  return {
    ...parsed,
    displayName: alias,
    ...(parsed.sb1Summary ? { sb1Summary: { ...parsed.sb1Summary, displayName: alias } } : {}),
    ...(parsed.at1Summary ? { at1Summary: { ...parsed.at1Summary, displayName: alias } } : {}),
    ...(parsed.tr1Summary ? { tr1Summary: { ...parsed.tr1Summary, displayName: alias } } : {}),
    ...(parsed.rp1Summary ? { rp1Summary: { ...parsed.rp1Summary, displayName: alias } } : {}),
  };
}

/**
 * Read any active IM1-, IM2-, WS1-, or VC1- Sovereign token from URL params
 * (?card=, #card=, ?vc=, #vc=, ?ws=, #ws=) or localStorage. Valid URL tokens are
 * persisted to `localStorage.setItem('cf-digicard', token)` so the player's card stays bound.
 */
export function getActiveDigiCardToken(
  storage: (Pick<Storage, 'getItem' | 'length' | 'key'> & Partial<Pick<Storage, 'setItem'>>) | null = typeof window !== 'undefined' ? window.localStorage : null,
  locationOverride?: { search?: string; hash?: string } | null,
): string | null {
  const loc =
    locationOverride !== undefined
      ? locationOverride
      : typeof window !== 'undefined'
        ? window.location
        : null;
  if (loc) {
    try {
      const searchParams = new URLSearchParams(loc.search ?? '');
      const hashParams = new URLSearchParams((loc.hash ?? '').replace(/^#/, ''));
      const fromUrl =
        extractDigiCardToken(searchParams.get('card')) ??
        extractDigiCardToken(searchParams.get('sb1')) ??
        extractDigiCardToken(searchParams.get('sb')) ??
        extractDigiCardToken(searchParams.get('bundle')) ??
        extractDigiCardToken(searchParams.get('vc')) ??
        extractDigiCardToken(searchParams.get('wb1')) ??
        extractDigiCardToken(searchParams.get('sp')) ??
        extractDigiCardToken(searchParams.get('sp1')) ??
        extractDigiCardToken(searchParams.get('mp')) ??
        extractDigiCardToken(searchParams.get('mp1')) ??
        extractDigiCardToken(searchParams.get('dm')) ??
        extractDigiCardToken(searchParams.get('dm1')) ??
        extractDigiCardToken(searchParams.get('at1')) ??
        extractDigiCardToken(searchParams.get('at')) ??
        extractDigiCardToken(searchParams.get('rp1')) ??
        extractDigiCardToken(searchParams.get('rp')) ??
        extractDigiCardToken(searchParams.get('tr1')) ??
        extractDigiCardToken(searchParams.get('tr')) ??
        extractDigiCardToken(searchParams.get('pv2')) ??
        extractDigiCardToken(searchParams.get('pv')) ??
        extractDigiCardToken(searchParams.get('pv1')) ??
        extractDigiCardToken(searchParams.get('ws')) ??
        extractDigiCardToken(hashParams.get('card')) ??
        extractDigiCardToken(hashParams.get('sb1')) ??
        extractDigiCardToken(hashParams.get('sb')) ??
        extractDigiCardToken(hashParams.get('bundle')) ??
        extractDigiCardToken(hashParams.get('vc')) ??
        extractDigiCardToken(hashParams.get('wb1')) ??
        extractDigiCardToken(hashParams.get('sp')) ??
        extractDigiCardToken(hashParams.get('sp1')) ??
        extractDigiCardToken(hashParams.get('mp')) ??
        extractDigiCardToken(hashParams.get('mp1')) ??
        extractDigiCardToken(hashParams.get('dm')) ??
        extractDigiCardToken(hashParams.get('dm1')) ??
        extractDigiCardToken(hashParams.get('at1')) ??
        extractDigiCardToken(hashParams.get('at')) ??
        extractDigiCardToken(hashParams.get('rp1')) ??
        extractDigiCardToken(hashParams.get('rp')) ??
        extractDigiCardToken(hashParams.get('tr1')) ??
        extractDigiCardToken(hashParams.get('tr')) ??
        extractDigiCardToken(hashParams.get('pv2')) ??
        extractDigiCardToken(hashParams.get('pv')) ??
        extractDigiCardToken(hashParams.get('pv1')) ??
        extractDigiCardToken(hashParams.get('ws'));
      if (fromUrl) {
        try {
          if (storage && typeof storage.setItem === 'function') {
            storage.setItem('cf-digicard', fromUrl);
          } else if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('cf-digicard', fromUrl);
          }
        } catch {
          /* ignore storage quota / private mode errors */
        }
        return fromUrl;
      }
    } catch {
      /* ignore URL parse errors */
    }
  }
  if (!storage) return null;
  try {
    for (const key of DIGICARD_STORAGE_KEYS) {
      const token = extractDigiCardToken(storage.getItem(key));
      if (token) return token;
    }
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && /digicard|sovereign|(?:im[12]|ws1?|vc1?|wb1?|sp1?|mp1?|dm1?|pv[12]?|tr1?|rp1?|at1?|sb1?)[_-]?token/i.test(key)) {
        const token = extractDigiCardToken(storage.getItem(key));
        if (token) return token;
      }
    }
  } catch {
    /* storage unavailable */
  }
  return null;
}

/**
 * Build the Cross-Mile Chess Fighter 3D Act II Odyssey URL for a Sonnet Man Act (1..5 -> chapter 7..11)
 * or encounter ID ('1-1'..'5-3'), appending `&card=<token>` when an active Sovereign DigiCard is present.
 */
export function getChessFighterStoryUrl(
  encounterOrAct: string | number,
  tokenOverride?: string | null,
  langOverride?: string | null,
): string {
  const rawAct = typeof encounterOrAct === 'number'
    ? encounterOrAct
    : Number.parseInt(String(encounterOrAct).split('-')[0], 10);
  const actNum = Number.isFinite(rawAct) ? Math.min(5, Math.max(1, rawAct)) : 1;
  const chapter = 6 + actNum;
  const base = `https://chessfighter.inspiredmile.com/#mode=story&chapter=${chapter}`;
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  const rawUrl = token ? `${base}&card=${encodeURIComponent(token)}` : base;
  return appendSisterMileLang(rawUrl, langOverride);
}

/**
 * Build the Chess Fighter World Tour Parlor & Arena URL, appending `&card=<token>` when bound.
 */
export function getChessFighterWorldTourUrl(
  tokenOverride?: string | null,
  langOverride?: string | null,
): string {
  const base = 'https://chessfighter.inspiredmile.com/#mode=world';
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  const rawUrl = token ? `${base}&card=${encodeURIComponent(token)}` : base;
  return appendSisterMileLang(rawUrl, langOverride);
}

/**
 * Build the Chess Fighter 42.7 3D Voxel Sanctum Monument URL (`#vc=<VC1>` or `#wb1=<WB1>`)
 * when a `VC1-` or `WB1-` token is active, falling back to `getChessFighterWorldTourUrl` otherwise.
 */
export function getChessFighterMonumentUrl(
  tokenOverride?: string | null,
  langOverride?: string | null,
): string {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  if (token && token.startsWith('SB1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#sb1=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('AT1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#at1=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('RP1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#rp1=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('TR1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#tr1=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('PV2-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#pv2=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('PV1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#pv=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('DM1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#dm=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('MP1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#mp=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('SP1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#sp=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('WB1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#wb1=${encodeURIComponent(token)}`, langOverride);
  }
  if (token && token.startsWith('VC1-')) {
    return appendSisterMileLang(`https://chessfighter.inspiredmile.com/#vc=${encodeURIComponent(token)}`, langOverride);
  }
  return getChessFighterWorldTourUrl(tokenOverride, langOverride);
}

function resolve3dExportCollection(
  token: string | null,
): 'blueprints' | 'dioramas' | 'passports' | 'convoys' | 'brackets' | 'replays' | 'attestations' | 'bundles' | null {
  if (!token) return null;
  if (token.startsWith('SB1-')) return 'bundles';
  if (token.startsWith('AT1-')) return 'attestations';
  if (token.startsWith('RP1-')) return 'replays';
  if (token.startsWith('TR1-')) return 'brackets';
  if (token.startsWith('PV2-')) return 'convoys';
  if (token.startsWith('PV1-')) return 'passports';
  if (token.startsWith('DM1-')) return 'dioramas';
  if (
    token.startsWith('VC1-') ||
    token.startsWith('WB1-') ||
    token.startsWith('WS1-') ||
    token.startsWith('SP1-') ||
    token.startsWith('MP1-')
  ) {
    return 'blueprints';
  }
  return null;
}

/**
 * Build the native Apple Vision Pro / iOS AR Quick Look `.USDZ` download endpoint URL
 * (`/ws/blueprints/usdz?token=...` or `/ws/dioramas/usdz?token=<DM1>`) when a verified
 * `VC1-`, `WB1-`, `WS1-`, `SP1-`, `MP1-`, or `DM1-` token is active, or `null` otherwise.
 */
export function getBlueprintUsdzUrl(tokenOverride?: string | null): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  const col = resolve3dExportCollection(token);
  if (!token || !col) return null;
  return `https://chessfighter.inspiredmile.com/ws/${col}/usdz?token=${encodeURIComponent(token)}`;
}

/**
 * Build the binary `.GLB` 3D mesh export endpoint URL
 * (`/ws/blueprints/glb?token=...` or `/ws/dioramas/glb?token=<DM1>`) when a verified
 * `VC1-`, `WB1-`, `WS1-`, `SP1-`, `MP1-`, or `DM1-` token is active, or `null` otherwise.
 */
export function getBlueprintGlbUrl(tokenOverride?: string | null): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  const col = resolve3dExportCollection(token);
  if (!token || !col) return null;
  return `https://chessfighter.inspiredmile.com/ws/${col}/glb?token=${encodeURIComponent(token)}`;
}

/**
 * Build the binary `.STL` 3D printing fabrication mesh export endpoint URL
 * (`/ws/blueprints/stl?token=...` or `/ws/dioramas/stl?token=<DM1>`) when a verified
 * `VC1-`, `WB1-`, `WS1-`, `SP1-`, `MP1-`, or `DM1-` token is active, or `null` otherwise.
 */
export function getBlueprintStlUrl(tokenOverride?: string | null): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  const col = resolve3dExportCollection(token);
  if (!token || !col) return null;
  return `https://chessfighter.inspiredmile.com/ws/${col}/stl?token=${encodeURIComponent(token)}`;
}

/**
 * Build the multi-color extruder-painted `.3MF` 3D fabrication keepsake endpoint URL
 * (`/ws/blueprints/3mf?token=...` or `/ws/dioramas/3mf?token=<DM1>`) when a verified
 * `VC1-`, `WB1-`, `WS1-`, `SP1-`, `MP1-`, or `DM1-` token is active, or `null` otherwise.
 */
export function getBlueprint3mfUrl(tokenOverride?: string | null): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  const col = resolve3dExportCollection(token);
  if (!token || !col) return null;
  return `https://chessfighter.inspiredmile.com/ws/${col}/3mf?token=${encodeURIComponent(token)}`;
}

/**
 * Build the Printable Heraldic Guild Convoy Charter `.SVG` keepsake endpoint URL
 * (`/ws/convoys/charter.svg?token=<PV2>`) when a verified `PV2-` token is active, or `null` otherwise.
 */
export function getConvoyCharterSvgUrl(tokenOverride?: string | null): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  if (!token || !token.startsWith('PV2-')) return null;
  return `https://chessfighter.inspiredmile.com/ws/convoys/charter.svg?token=${encodeURIComponent(token)}`;
}

export const getBlueprintCharterSvgUrl = getConvoyCharterSvgUrl;

/**
 * Build the Printable Championship Tournament & Guild Regatta Wallchart `.SVG` keepsake endpoint URL
 * (`/ws/brackets/wallchart.svg?token=<TR1>`) when a verified `TR1-` token is active, or `null` otherwise.
 */
export function getBracketWallchartSvgUrl(tokenOverride?: string | null): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  if (!token || !token.startsWith('TR1-')) return null;
  return `https://chessfighter.inspiredmile.com/ws/brackets/wallchart.svg?token=${encodeURIComponent(token)}`;
}

export const getBlueprintWallchartSvgUrl = getBracketWallchartSvgUrl;

/**
 * Build the Printable Replay Cartridge Zoetrope Storyboard `.SVG` keepsake endpoint URL
 * (`/ws/replays/storyboard.svg?token=<RP1>`) when a verified `RP1-` token is active, or `null` otherwise.
 */
export function getReplayStoryboardSvgUrl(tokenOverride?: string | null): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  if (!token || !token.startsWith('RP1-')) return null;
  return `https://chessfighter.inspiredmile.com/ws/replays/storyboard.svg?token=${encodeURIComponent(token)}`;
}

export const getBlueprintStoryboardSvgUrl = getReplayStoryboardSvgUrl;

/**
 * Build the Printable Sovereign Season Merkle Attestation Diploma `.SVG` keepsake endpoint URL
 * (`/ws/attestations/diploma.svg?token=<AT1>[&alias=<utf8Name>]`) when a verified `AT1-` token is active, or `null` otherwise.
 */
export function getAttestationDiplomaSvgUrl(
  tokenOverride?: string | null,
  aliasOverride?: string | null,
): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  if (!token || !token.startsWith('AT1-')) return null;
  const alias = resolveActiveCrossMileAlias(aliasOverride);
  const aliasPart = alias ? `&alias=${encodeURIComponent(alias)}` : '';
  return `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encodeURIComponent(token)}${aliasPart}`;
}

export const getBlueprintDiplomaSvgUrl = getAttestationDiplomaSvgUrl;

/**
 * Build the Printable Sovereign Season Bundle Reliquary Folio `.SVG` keepsake endpoint URL
 * (`/ws/bundles/folio.svg?token=<SB1>[&alias=<utf8Name>]`) when a verified `SB1-` token is active, or `null` otherwise.
 */
export function getBundleFolioSvgUrl(
  tokenOverride?: string | null,
  aliasOverride?: string | null,
): string | null {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  if (!token || !token.startsWith('SB1-')) return null;
  const alias = resolveActiveCrossMileAlias(aliasOverride);
  const aliasPart = alias ? `&alias=${encodeURIComponent(alias)}` : '';
  return `https://chessfighter.inspiredmile.com/ws/bundles/folio.svg?token=${encodeURIComponent(token)}${aliasPart}`;
}

export const getBlueprintFolioSvgUrl = getBundleFolioSvgUrl;

/**
 * Build the Fourth-Mile VoxelCamp Kruzhok URL, carrying `?sb1=<SB1>` for Season Bundles, `?wb1=<WB1>` for WB1 Workbenches,
 * `#vc=<VC1>` for VC1 Blueprints, `#ws=<WS1>` for WS1 Vinyl LPs, or `#card=<IM>` for DigiCards.
 */
export function getVoxelCampUrl(
  tokenOverride?: string | null,
  langOverride?: string | null,
): string {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  let raw = 'https://voxelcamp.inspiredmile.com/';
  if (token) {
    if (token.startsWith('SB1-')) raw = `https://voxelcamp.inspiredmile.com/?sb1=${encodeURIComponent(token)}`;
    else if (token.startsWith('AT1-')) raw = `https://voxelcamp.inspiredmile.com/?at1=${encodeURIComponent(token)}`;
    else if (token.startsWith('RP1-')) raw = `https://voxelcamp.inspiredmile.com/?rp1=${encodeURIComponent(token)}`;
    else if (token.startsWith('TR1-')) raw = `https://voxelcamp.inspiredmile.com/?tr1=${encodeURIComponent(token)}`;
    else if (token.startsWith('PV2-')) raw = `https://voxelcamp.inspiredmile.com/?pv2=${encodeURIComponent(token)}`;
    else if (token.startsWith('PV1-')) raw = `https://voxelcamp.inspiredmile.com/?pv=${encodeURIComponent(token)}`;
    else if (token.startsWith('DM1-')) raw = `https://voxelcamp.inspiredmile.com/?dm=${encodeURIComponent(token)}`;
    else if (token.startsWith('MP1-')) raw = `https://voxelcamp.inspiredmile.com/?mp=${encodeURIComponent(token)}`;
    else if (token.startsWith('SP1-')) raw = `https://voxelcamp.inspiredmile.com/?sp=${encodeURIComponent(token)}`;
    else if (token.startsWith('WB1-')) raw = `https://voxelcamp.inspiredmile.com/?wb1=${encodeURIComponent(token)}`;
    else if (token.startsWith('VC1-')) raw = `https://voxelcamp.inspiredmile.com/#vc=${encodeURIComponent(token)}`;
    else if (token.startsWith('WS1-')) raw = `https://voxelcamp.inspiredmile.com/#ws=${encodeURIComponent(token)}`;
    else raw = `https://voxelcamp.inspiredmile.com/#card=${encodeURIComponent(token)}`;
  }
  return appendSisterMileLang(raw, langOverride);
}

/**
 * Build the Waysong Ezo Road-Song URL, carrying `#ws=<WS1>` for WS1 Vinyl LPs,
 * `#vc=<VC1>`, `#wb1=<WB1>`, `#sp=<SP1>`, `#mp=<MP1>`, `#dm=<DM1>`, `#pv=<PV1>`, `#pv2=<PV2>`, `#tr1=<TR1>`, `#rp1=<RP1>`, `#at1=<AT1>`, `#sb1=<SB1>`, or `#card=<IM>`.
 */
export function getWaysongUrl(
  tokenOverride?: string | null,
  langOverride?: string | null,
): string {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  let raw = 'https://waysong.inspiredmile.com/';
  if (token) {
    if (token.startsWith('WS1-')) raw = `https://waysong.inspiredmile.com/#ws=${encodeURIComponent(token)}`;
    else if (token.startsWith('SB1-')) raw = `https://waysong.inspiredmile.com/#sb1=${encodeURIComponent(token)}`;
    else if (token.startsWith('AT1-')) raw = `https://waysong.inspiredmile.com/#at1=${encodeURIComponent(token)}`;
    else if (token.startsWith('RP1-')) raw = `https://waysong.inspiredmile.com/#rp1=${encodeURIComponent(token)}`;
    else if (token.startsWith('TR1-')) raw = `https://waysong.inspiredmile.com/#tr1=${encodeURIComponent(token)}`;
    else if (token.startsWith('PV2-')) raw = `https://waysong.inspiredmile.com/#pv2=${encodeURIComponent(token)}`;
    else if (token.startsWith('PV1-')) raw = `https://waysong.inspiredmile.com/#pv=${encodeURIComponent(token)}`;
    else if (token.startsWith('DM1-')) raw = `https://waysong.inspiredmile.com/#dm=${encodeURIComponent(token)}`;
    else if (token.startsWith('MP1-')) raw = `https://waysong.inspiredmile.com/#mp=${encodeURIComponent(token)}`;
    else if (token.startsWith('SP1-')) raw = `https://waysong.inspiredmile.com/#sp=${encodeURIComponent(token)}`;
    else if (token.startsWith('WB1-')) raw = `https://waysong.inspiredmile.com/#wb1=${encodeURIComponent(token)}`;
    else if (token.startsWith('VC1-')) raw = `https://waysong.inspiredmile.com/#vc=${encodeURIComponent(token)}`;
    else raw = `https://waysong.inspiredmile.com/#card=${encodeURIComponent(token)}`;
  }
  return appendSisterMileLang(raw, langOverride);
}

/**
 * Build the Inspired Mile Card Ledger URL, carrying `#ws=<WS1>` for WS1 Vinyl LPs,
 * `#vc=<VC1>`, `#wb1=<WB1>`, `#sp=<SP1>`, `#mp=<MP1>`, `#dm=<DM1>`, `#pv=<PV1>`, `#pv2=<PV2>`, `#tr1=<TR1>`, `#rp1=<RP1>`, `#at1=<AT1>`, `#sb1=<SB1>`, or `#card=<IM>`.
 */
export function getInspiredMileCardLedgerUrl(
  tokenOverride?: string | null,
  langOverride?: string | null,
): string {
  const token = tokenOverride !== undefined ? extractDigiCardToken(tokenOverride) : getActiveDigiCardToken();
  let raw = 'https://inspiredmile.com/card';
  if (token) {
    if (token.startsWith('WS1-')) raw = `https://inspiredmile.com/card#ws=${encodeURIComponent(token)}`;
    else if (token.startsWith('SB1-')) raw = `https://inspiredmile.com/card#sb1=${encodeURIComponent(token)}`;
    else if (token.startsWith('AT1-')) raw = `https://inspiredmile.com/card#at1=${encodeURIComponent(token)}`;
    else if (token.startsWith('RP1-')) raw = `https://inspiredmile.com/card#rp1=${encodeURIComponent(token)}`;
    else if (token.startsWith('TR1-')) raw = `https://inspiredmile.com/card#tr1=${encodeURIComponent(token)}`;
    else if (token.startsWith('PV2-')) raw = `https://inspiredmile.com/card#pv2=${encodeURIComponent(token)}`;
    else if (token.startsWith('PV1-')) raw = `https://inspiredmile.com/card#pv=${encodeURIComponent(token)}`;
    else if (token.startsWith('DM1-')) raw = `https://inspiredmile.com/card#dm=${encodeURIComponent(token)}`;
    else if (token.startsWith('MP1-')) raw = `https://inspiredmile.com/card#mp=${encodeURIComponent(token)}`;
    else if (token.startsWith('SP1-')) raw = `https://inspiredmile.com/card#sp=${encodeURIComponent(token)}`;
    else if (token.startsWith('WB1-')) raw = `https://inspiredmile.com/card#wb1=${encodeURIComponent(token)}`;
    else if (token.startsWith('VC1-')) raw = `https://inspiredmile.com/card#vc=${encodeURIComponent(token)}`;
    else raw = `https://inspiredmile.com/card#card=${encodeURIComponent(token)}`;
  }
  return appendSisterMileLang(raw, langOverride);
}

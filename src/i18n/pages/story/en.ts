/**
 * Story mode, in English: the reference for this area.
 *
 * The acts and encounters are written once, in src/lib/story-mode.ts; their keys
 * are built from it here (story.act.<n>.name, story.enc.<id>.narrative, …) so the
 * English cannot drift from the data. Every other language's file spells the same
 * keys out. Shakespeare's own lines inside a narrative stay in English in every
 * language, like the quotations on the cards.
 */
import { ACTS, IRON_RESONANCE_STANZAS } from '../../../lib/story-mode';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

const messages: Record<string, string> = {
  'story.meta.title': 'Story Mode',
  'story.meta.description': "Journey through Shakespeare's worlds in this single-player campaign.",
  'story.badge': 'Campaign',
  'story.title': 'Story Mode',
  'story.intro': 'Journey through 5 acts across Shakespeare\'s greatest works and uncover the secrets of the Globe. In this version of the game, an encounter opens its scene but starts no duel.',
  'story.journey': 'Your Journey',
  'story.progress': '{done} / {total} encounters completed',
  'story.stars': 'Stars',
  'story.difficulty.easy': 'Easy',
  'story.difficulty.medium': 'Medium',
  'story.difficulty.hard': 'Hard',
  'story.bridge.kicker': 'Verse & Iron — Cross-Mile Arena Bridge',
  'story.bridge.cta': 'Fight This Act in Chess Fighter 3D (Act II Cross-Mile Odyssey)',
  'story.bridge.resonance': "Carrying your Sovereign Card grants Verse Resonance (+⚡ Opening Super Meter) in Chess Fighter's corresponding Act II chapter.",
  'story.crossmile.badge': '2-Act Cross-Mile Campaign',
  'story.crossmile.title': 'Sonnet Man × Chess Fighter — “Verse & Iron”',
  'story.crossmile.desc': "Step from Act I's Shakespearean stages into Act II's 3D tactical arena. Bring a Sovereign Card across the mile to awaken Verse Resonance (+⚡ Opening Super Meter).",
  'story.crossmile.cta': 'Enter Act II in Chess Fighter 3D',
  'story.crossmile.waysongCta': 'Carry to Waysong',
  'story.crossmile.ledgerCta': 'Card Ledger',
  'story.crossmile.worldtourCta': 'Explore World Tour Parlor & Arena',
  'story.crossmile.cardNone': 'Return portal ready — bring back a Sovereign Card from Chess Fighter to awaken Iron Resonance.',
  'story.crossmile.cardSynced': 'Sovereign Card synced — earn a win, capture, or promotion in Chess Fighter to awaken Iron Resonance:',
  'story.crossmile.cardResonant': 'Sovereign Card synced with martial feats — Iron Resonance unlocked:',
  'story.crossmile.cardWaysong': 'Pressed Vinyl LP synced — Road-Song Resonance unlocked:',
  'story.iron.kicker': 'Return Portal — Citadelle Martial Iron',
  'story.iron.badge': 'Iron Resonance Active (+1 Bonus Laureate Star Credit & Citadelle Chorus Stanzas)',
  'story.iron.title': 'The Citadelle Chronicler Recognizes Your Martial Feats',
  'story.iron.desc': 'Your Sovereign Card returned from Chess Fighter tempered in battle. Every opened scene now awakens a martial couplet from the Citadelle Chorus.',
  'story.iron.stat.elo': 'ELO Rating',
  'story.iron.stat.captures': 'Captures',
  'story.iron.stat.promotions': 'Promotions',
  'story.iron.stat.rarity': 'Rarity',
  'story.iron.chorusLabel': 'The Citadelle Chorus — Iron Resonance Couplet',
  'story.road.kicker': 'Return Portal — Waysong Pressed Vinyl LP',
  'story.road.badge': 'Road-Song Resonance Active (+1 Bonus Laureate Star Credit)',
  'story.road.title': 'The Waysong Chronicler Recognizes Your Road-Song LP',
  'story.road.desc': "Your Pressed Vinyl LP crossed the mile from Ezo's post-stations. Every opened scene now carries Road-Song Resonance (+1 Bonus Laureate Star Credit).",
  'story.road.stat.transit': 'Transit',
  'story.road.stat.miles': 'Miles',
  'story.road.stat.score': 'Road Score',
  'story.road.stat.verses': 'Verses',
  'story.crossmile.voxelcampCta': 'Open in VoxelCamp',
  'story.crossmile.cardVoxelCamp': 'VoxelCamp Blueprint synced — Kruzhok Mastery Resonance unlocked:',
  'story.vc.kicker': 'Return Portal — VoxelCamp Kruzhok Blueprint',
  'story.vc.badge': 'Kruzhok Mastery Resonance Active (+1 Bonus Laureate Star Credit)',
  'story.vc.title': 'The VoxelCamp Polymath Recognizes Your Kruzhok Blueprint',
  'story.vc.desc': 'Your verified VoxelCamp blueprint crossed the mile from the Kruzhok ateliers. Every opened scene now carries Polymath Resonance (+1 Bonus Laureate Star Credit).',
  'story.vc.stat.rank': 'Sovereign Rank',
  'story.vc.stat.expedition': 'Expedition',
  'story.vc.stat.mastery': 'Mastered',
  'story.vc.stat.viva': 'Viva Badge',
};

for (const act of ACTS) {
  messages[`story.act.${act.id}.label`] = `Act ${ROMAN[act.id - 1]}`;
  messages[`story.act.${act.id}.name`] = act.name;
  messages[`story.act.${act.id}.desc`] = act.description;
  messages[`story.iron.stanza.${act.id}.title`] = IRON_RESONANCE_STANZAS[act.id].title;
  for (const e of act.encounters) {
    messages[`story.enc.${e.id}.name`] = e.name;
    messages[`story.enc.${e.id}.desc`] = e.description;
    messages[`story.enc.${e.id}.narrative`] = e.narrative;
  }
}

export default messages;

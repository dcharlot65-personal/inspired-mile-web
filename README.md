# Sonnet Man — First Mile of Inspired Mile

**Live:** [https://sonnetman.inspiredmile.com/](https://sonnetman.inspiredmile.com/)  
**Ecosystem Hub & Card Ledger:** [https://inspiredmile.com/](https://inspiredmile.com/) · [Card Verifier](https://inspiredmile.com/card) · [Developers & SDK](https://inspiredmile.com/developers)

**Sonnet Man** is the First Mile of the **Inspired Mile** interactive entertainment ecosystem (Voyage Tracable, LLC): a collectible poetic card game where every move is a verse you write or speak. Built around Shakespeare's houses, the Romantics, world mythology, and Devon Glover's *Shakespeare on the Go* creative vision, Sonnet Man runs its poetic opponent, verse judge, multilingual speech recognition, and English voice synthesis **entirely on the player's device** with zero server-side AI inference.

---

## Core Architecture & Features

### 1. Client-Side WebGPU & WASM Poetic AI
- **Zero Cloud Inference:** All solo duels are scored by deterministic, seeded poetic craft rules (`src/lib/verse/`) paired with optional in-browser ONNX/WebGPU models via `@huggingface/transformers`:
  - **Grand Tier:** `Gemma 4 E2B` (`onnx-community/gemma-4-E2B-it-ONNX`, ~3.1 GB)
  - **Standard Tier:** `LFM3 1.7B` (`onnx-community/LFM3-1.7B-ONNX`, ~1.1 GB)
  - **Lite Tier:** `LFM2.5 350M` (`LiquidAI/LFM2.5-350M-ONNX`, ~295 MB)
- **Measured Language Gates & Prompt-Injection Defences:** Models write and judge only in the languages where they passed empirical evaluation (`docs/language/MODEL-EVAL.md`); everywhere else, the written opponent and deterministic rule judge take the stage. AI-authored text carries machine-readable EU AI Act Art. 50(2) provenance attributes (`src/lib/ai-marking.ts`).
- **Private On-Device Speech & Voice:**
  - **Ear (`src/lib/ear.ts`):** Multilingual `Whisper` (`onnx-community/whisper-base`, WASM SIMD) transcribes spoken verses locally without sending audio to browser vendor servers.
  - **Voice (`src/lib/thespian-voice.ts`):** `Kokoro-82M` (`onnx-community/Kokoro-82M-v1.0-ONNX`, voice `bm_george`) speaks opponent verses using a clean, license-verified grapheme-to-phoneme pipeline (`src/lib/voice/g2p-en.ts`, CMU Pronouncing Dictionary + public-domain NRL Report 7948 rules; verified at build time by `scripts/check-no-espeak.mjs`).

### 2. 16-Locale Interface, Phonetics & Bidirectional RTL
- Complete interface, card rules, trivia, quote challenges, and poetic duel support across **16 languages**:
  `en`, `es`, `fr`, `de`, `it`, `pt` (BR), `pl`, `ru`, `ar` (RTL), `hi`, `zh`, `ja`, `ko`, `vi`, `th`, and `id`.
- Per-language rhyme and syllable engines backed by pinned CMU, Wiktionary, Unihan, CC-CEDICT, MeCab IPADIC, and JMdict tables (`src/lib/verse/sound/`).
- Full Arabic right-to-left (`dir="rtl"`) layout with Unicode UAX #9 directional isolation (`<bdi>`, `lang="en" dir="ltr"`) for proper names, card codes, and signed numbers.

### 3. Strict COPPA & Zero Pre-Age-Gate Foreign Requests
- **Zero Pre-Gate Network Leakage:** Before a visitor clears the age gate (`adult` or `teen-consented` in `localStorage`), **zero requests** leave the browser to any external origin—enforced across all routes by `tests/third-party.spec.ts` and `tests/third-party-allowlist.ts`.
- All ONNX Runtime WASM binaries, Three.js Draco/KTX2 transcoders, and Babylon.js WebXR rays are self-hosted directly from `sonnetman.inspiredmile.com`.
- Cross-Mile token decoding (`IM1-`, `IM2-`, `WS1-`, `VC1-`, `WB1-`, `SP1-`, `MP1-`, `DM1-`, `PV1-`, `PV2-`, `TR1-`, `RP1-`, `CFS1-`, `#tale=`) runs 100% offline in browser memory with zero network calls.

### 4. Spatial WebXR (`/vr` & `/theatre`) Across 5 Device Classes
- **`/vr` Spatial Card Gallery (`src/pages/vr.astro`, `src/lib/vr-engine.ts`):** Walk among Character and Relic/Potion cards in immersive WebXR on **Meta Quest 3** (controllers & teleportation) and **Apple Vision Pro** (gaze + pinch), or orbit smoothly in 3D on **Desktop**, **Laptop**, **Tablet**, and **Phone**.
  - **Cross-Mile Stage Resonance, Vision Pro `<a rel="ar">` `.USDZ` Quick Look, `.GLB`, `.STL`, Multi-Color `.3MF`, Charter `.SVG`, Wallchart `.SVG` & Storyboard `.SVG` Keepsakes & 3D `VC1` / `WB1` / `SP1` / `MP1` / `DM1` / `PV1` / `PV2` / `TR1` / `RP1` Stage Props:** Arriving via `/vr?vc=VC1-...`, `/vr?wb1=WB1-...`, `/vr?sp=SP1-...`, `/vr?mp=MP1-...`, `/vr?dm=DM1-...`, `/vr?pv=PV1-...`, `/vr?pv2=PV2-...`, `/vr?tr1=TR1-...`, `/vr?rp1=RP1-...`, `/vr?ws=WS1-...`, `/vr?card=WS1-...`, `/vr?card=IM2-...`, or `/vr#tale=lute&seed=42`—or tapping the gaze-and-pinch stage-motif pills (`lantern`, `lute`, `tempest`, `crown`)—shifts the Babylon.js hemisphere/rim lighting, central resonance torus ring, and card pedestals across 10 stage palettes (`lantern` warm amber, `crown` sovereign gold, `rose` velvet crimson, `dagger` silver-blue, `tempest` electric cyan, `lute` emerald, `mask` royal violet, `banner` cobalt, `ws1` Meiji brass-gold, `vc1` Kruzhok cobalt-cyan), materializes any `VC1-...` blueprint, `WB1-...` 3D Collaborative Workbench, `SP1-...` Cryo-Specimen Caddy, `MP1-...` Archival Manuscript Codex & Optical Breadboard, `DM1-...` `4×4` Multi-Plinth Tabletop Diorama, `PV1-...` 5-Mile Sovereign Passport Reliquary & Astrolabe, `PV2-...` Multi-Banner Guild Standard & Formation Dais, `TR1-...` Championship Trophy Chalice & `4`/`8`-Seed Bracket Obelisk, or `RP1-...` Brass Replay Cartridge & Rotating Mechanical Zoetrope Drum (`RPLY-01` / `RPLY-02`, RLE frame slats, `64`-bit `stateFingerprint` seal, and `1..2` actor figurines) as a lit, rotating **3D Stage Pedestal & Sculpture** (`vc1-stage-prop`), and surfaces native Apple Vision Pro / iOS `<a rel="ar">` `.USDZ` Quick Look, `.GLB`, `.STL`, multi-color extruder-painted `.3MF`, printable `PV2` `/ws/convoys/charter.svg`, printable `TR1` `/ws/brackets/wallchart.svg`, and printable `RP1` `/ws/replays/storyboard.svg` keepsake links (`/ws/blueprints/*`, `/ws/dioramas/*`, `/ws/passports/*`, `/ws/convoys/*`, `/ws/brackets/*`, and `/ws/replays/{usdz|glb|stl|3mf|storyboard.svg}?token=...`) on `/vr` and `/story`.
- **`/theatre` XR Duel Stage, `IMP1` Smart Plinth (`IMP1 fw v0.7.4`, `opt_pose` Calibration + `CF-CHIRP` Acoustic Beam + `CFS1` `p2p_sync` Air-Gap Peer Sync), `VC1`/`WB1`/`SP1`/`MP1`/`DM1`/`PV1`/`PV2`/`TR1`/`RP1` Stage Apparatus & Optical `6×6 CF-TAG` Scanner (`src/pages/theatre.astro`, `src/lib/xr/theatre.ts`, `src/lib/xr/imp1-plinth.ts`, `src/lib/xr/cftag-vision.ts`):** Stages the full three-round poetic duel in WebXR VR or passthrough AR with CJK/Thai/RTL-aware 3D text wrapping, live **`IMP1` v1.0 Smart Plinth (`IMP1 fw v0.7.4`)** hardware pairing over **Web Bluetooth GATT** (`494d5031-0001-4000-8000-564f59414745`, `<= 180B` chunked JSON-Lines), **USB-CDC WebSerial** (`115200 8N1`, `0x303a`), the **Virtual `4×4` Tabletop Plinth** (`?plinth=virtual`), **zero-BLE Webcam `6×6 CF-TAG` Optical Card Scanning** (`#scan-cftag-cam` / `?cftag=demo`), **`opt_pose` / `opt_pose_ack` Optical Camera Pose Calibration Sync** (`calibrateOpticalPose(yawDeg, tagsCount)`), **`CF-CHIRP` Acoustic Air-Gap Token Beam** (`beamAcousticChirp(token, profile)` emitting `{"imp":1,"cmd":"chirp_tx",...}` -> `{"imp":1,"ev":"chirp_ack","ok":true,"fw":"0.7.4",...}`), and **`CFS1-...` Zero-Server Air-Gap WebRTC Peer Plinth Sync** (`syncPeerPlinth(peerCallsign, frame, rttUs)` emitting `{"imp":1,"cmd":"p2p_sync",...}` -> `{"imp":1,"ev":"p2p_ack","ok":true,"fw":"0.7.4",...}`). Seating or holding cards on `a1..c1` selects characters, `d1`/`a2` stages relics, `b2` stages potions, stances (`0°` Guard, `90°` Relic, `270°` Potion, `180°` Speak/Submit/Next) drive play hands-free, `WS1-` vinyl LPs tint the stage in Meiji brass-gold while `VC1-`, `WB1-`, `SP1-`, `MP1-`, `DM1-`, `PV1-`, `PV2-`, `TR1-`, and `RP1-` tokens awaken Kruzhok cobalt-cyan resonance, light `DM1`, `PV2`, `TR1`, and `RP1` actor/seed `a1..d4` `SK6812` bays on the `4×4` Tabletop Plinth, and materialize a 3D `VC1`/`WB1`/`SP1`/`MP1`/`DM1`/`PV1`/`PV2`/`TR1`/`RP1` Stage Assembly (`vc1-stage-prop`) beside the poet's lectern across flat screen, Quest 3 `immersive-ar` passthrough, and Vision Pro `immersive-vr`, and `write_ndef` stamps `IM1-`/`IM2-`/`PV2-`/`TR1-`/`RP1-`/`CFS1-` tokens back to seated NTAG424 cards with zero network calls.

---

## The 4-Mile Inspired Mile Ecosystem

Sonnet Man interoperates seamlessly across the live properties of **Inspired Mile**:

| Property | Live URL | Role & Cross-Mile Artifacts |
| :--- | :--- | :--- |
| **Inspired Mile Hub & Ledger** | [https://inspiredmile.com](https://inspiredmile.com) | Ecosystem portal, [Sovereign Card, LP & Printable `120 × 120 mm` `VC1 + CF-TAG` Vector Sleeve Verifier (`/card#vc=`)](https://inspiredmile.com/card), and [Developer Portal (`/developers`)](https://inspiredmile.com/developers) |
| **Sonnet Man** *(First Mile)* | [https://sonnetman.inspiredmile.com](https://sonnetman.inspiredmile.com) | 16-locale Shakespearean poetic card duels, Story Mode, Spatial WebXR (`/vr`, `/theatre`), `IMP1 fw v0.7.4` Smart Plinth (`opt_pose` + `CF-CHIRP` + `p2p_sync`), and Rust `/api/v1/digicards` authority |
| **Chess Fighter 43.2** *(Second Mile)* | [https://chessfighter.inspiredmile.com](https://chessfighter.inspiredmile.com) | 3D martial tactical chess arena, `#vc=` / `#wb1=` / `#sp=` / `#mp=` / `#dm=` / `#pv=` / `#pv2=` / `#tr1=` / `#rp1=` 3D Voxel Sanctum Monuments, `4×4` Diorama Tables, Sovereign Passport Reliquaries, Guild Convoys, Championship Brackets & Zoetrope Replay Cartridges, Spoken Sanctuary (`CFW1` worlds, `CFDR1` director reels), *1001 Nights* Chronicler, Cloud Blueprint, Diorama, Passport, Convoy, Bracket & Replay Exporters (`/ws/blueprints/*`, `/ws/dioramas/*`, `/ws/passports/*`, `/ws/convoys/*`, `/ws/brackets/*` & `/ws/replays/{3mf|stl|usdz|glb|storyboard.svg}`), and `cf-relay v4.1.0` live MCP server (`23` MCP tools including `verify_rp1_replay`, `verify_tr1_bracket`, `verify_pv2_convoy`, `verify_pv1_passport`, `export_4x4_diorama`, `verify_mp1_manuscript`, `verify_sp1_specimen` & `export_3d_blueprint_3mf`) |
| **Waysong 12.4** *(Third Mile)* | [https://waysong.inspiredmile.com](https://waysong.inspiredmile.com) | Meiji Ezo road-song journey, CRC-8 verified `WS1-` Pressed Vinyl LP records + 3D Vinyl Turntable keepsake exports, and `#vc=` / `#wb1=` / `#sp=` / `#mp=` / `#dm=` / `#pv=` / `#pv2=` / `#tr1=` / `#rp1=` 3D roadside Kruzhok Shrines |
| **VoxelCamp 4.9** *(Fourth Mile)* | [https://voxelcamp.inspiredmile.com](https://voxelcamp.inspiredmile.com) | Kruzhok polymath invention ateliers, `WB1-` 3D Collaborative Workbench (`?wb1=`), `SP1-` Cryo-Specimen Caddy (`?sp=`), `MP1-` Peer Manuscript Codex (`?mp=`), `DM1-` `4×4` Multi-Plinth Diorama (`?dm=`), `PV1-` 5-Mile Sovereign Passport (`?pv=`), `PV2-` Multi-Player Guild Convoy Charter (`?pv2=`), `TR1-` Tournament & Guild Regatta Bracket (`?tr1=`), `RP1-` Replay Cartridge (`?rp1=`), Cloud Blueprint Gallery, CRC-8 verified `VC1-` Mastery & Blueprint badges (`VC-01..VC-12`), and printable `120 × 120 mm` `VC1 + CF-TAG` sheets |

### Cross-Mile Portable Tokens & Developer Surfaces
- **`IM1-` & `IM2-` Sovereign Digi-Physical Cards:** Backed by the Rust Axum state machine (`backend/src/digicard.rs`, `/api/v1/digicards`), NTAG424 DNA monotonic tap-counter anti-replay protection, Yin/Yang microjoule accounting, and deterministic RFC 8032 Ed25519 signatures (`IM2-<payload_b64url>.<sig_b64url>`). Carrying a tempered card into `/story` or `/vr` awakens **Iron Resonance** (+1 Bonus Laureate Star Credit & Citadelle Chorus martial couplets).
- **`WS1-` Pressed Vinyl LP Tokens:** Compact binary Base64URL tokens protected by CRC-8 (`init 0x5A, poly 0x07`) encoding Ezo transit vehicle, miles traveled, road score, and verse events. Carrying `?ws=WS1-...`, `?card=WS1-...`, or `#ws=WS1-...` into `/`, `/story`, or `/vr` awakens **Road-Song Resonance** locally with zero network overhead and surfaces native `<a rel="ar">` `.USDZ` Quick Look, `.GLB`, `.STL`, and multi-color extruder-painted `.3MF` 3D Vinyl Turntable keepsake fabrication links.
- **`VC1-` VoxelCamp Mastery & Blueprint Tokens:** Compact `13 + 3*N + 1` byte RFC 4648 §5 Base64URL frames protected by CRC-8 (`init 0x5A, poly 0x07`) encoding Kruzhok biome, `VC-01..VC-12` expedition, 12-expedition mastery bitmask, Viva & Shadowbox badges, Sovereign Rank (`Wayfarer Apprentice`, `Kruzhok Inventor`, `Meister Polymath`, `Sovereign Architect`), microjoule budget, and design seed. Carrying `?vc=VC1-...`, `#vc=VC1-...`, or `?card=VC1-...` across `/`, `/story`, `/vr`, and `/theatre` awakens **Kruzhok Mastery Resonance** (+1 Bonus Laureate Star Credit & Kruzhok Cobalt-Cyan `vc1` stage lighting) with zero network calls, and links directly to `VoxelCamp 4.9` (`#vc=`), `Chess Fighter 43.2` 3D Voxel Sanctum Monuments (`#vc=`), `Waysong 12.4` 3D roadside Kruzhok Shrines (`#vc=`), native Vision Pro / iOS `<a rel="ar">` `.USDZ` Quick Look (`/ws/blueprints/usdz?token=`), `.GLB` mesh export (`/ws/blueprints/glb?token=`), `.STL` 3D fabrication (`/ws/blueprints/stl?token=`), multi-color `.3MF` fabrication (`/ws/blueprints/3mf?token=`), and `inspiredmile.com/card#vc=` printable `120 × 120 mm` `VC1 + CF-TAG` vector sleeves.
- **`WB1-` 3D Collaborative Workbench Tokens:** Compact `2 + 2*N + 1` byte (`0 <= N <= 160`) CRC-8 verified Base64URL frames encoding `8×6×8` molecular, neural, and circuit workbench assemblies (`MarbleVoxel`, `CopperBus`, `LogicGate`, `PhotonBeacon`, `CarbonAtom`, `OxygenAtom`, `NitrogenAtom`, `SynapseSoma`) and automatically inferred 3D `covalent`, `neural_axon`, and `circuit_trace` bonds—materialized as lit 3D stage apparatuses with cylindrical bond struts in `/vr?wb1=...` and `/theatre?wb1=...` (`im: "WB1-..."` on `IMP1`), with native `<a rel="ar">` `.USDZ` Quick Look, `.GLB`, `.STL`, and multi-color `.3MF` links on `/vr` and `/story`.
- **`SP1-` Cryo-Specimen Caddy Tokens:** Compact `10..=28` byte unpadded RFC 4648 §5 Base64URL frames protected by 4-byte little-endian IEEE 802.3 CRC-32 encoding `SYN-01..SYN-04` synthesis mask, mounted specimen ampoule (`0..=12`, `50..=100%` purity), and up to `6` hexagonal cryo-vial slots across all `13` canonical `SPEC-*` & `FIELD-*` specimens (`SPEC-WET`..`FIELD-GEO`)—materialized offline as a rotating 3D Cryo-Specimen Caddy stage prop in `/vr?sp=...` and `/theatre?sp=...&plinth=virtual` (`im: "SP1-..."` on `IMP1`), with `.USDZ` (`<a rel="ar">`), `.GLB`, `.STL`, and `.3MF` keepsake links on `/vr` and `/story`.
- **`MP1-` Peer Manuscript Codex Tokens:** Canonical `28`-byte (`24`-byte LE payload + `4`-byte LE IEEE 802.3 CRC-32) unpadded RFC 4648 §5 Base64URL frames encoding Kruzhok lab category (`WetLab`..`MakerLab`), archival season (`Spring..Winter`), Peer-Reproduced & Viva-Verified flags, `SYN-01..SYN-04` synthesis mask, primary specimen ID, 3 calibrated optical actuator channels (`actuatorU8[3]`), OLS linear regression metrics (`rSquaredBp`, `slopeMilli`, `interceptCenti`, `rmseMilli`), trial/cohort counts (`nTrials`, `peerCohorts`), `vc1Seed`, and 4-byte ASCII `authorTag`—materialized offline as a rotating 3D Archival Manuscript Codex & Optical Breadboard stage prop in `/vr?mp=...` and `/theatre?mp=...&plinth=virtual` (`im: "MP1-..."` on `IMP1`), with `.USDZ` (`<a rel="ar">`), `.GLB`, `.STL`, and `.3MF` keepsake links on `/vr` and `/story`.
- **`DM1-` `4×4` Multi-Plinth Tabletop Diorama Tokens:** Unpadded RFC 4648 §5 Base64URL frames (`8`-byte header + `K <= 16` strictly ascending `a1..d4` square entries with `0°/90°/180°/270°` rotation and verified `VC1-`/`WB1-`/`WS1-`/`SP1-`/`MP1-`/`IM1-`/`CF:` child tokens + `4`-byte LE IEEE 802.3 CRC-32)—materialized offline as a `16`-bay `4×4` WebXR tabletop diorama in `/vr?dm=...` and `/theatre?dm=...&plinth=virtual` (lighting the corresponding `a1..d4` `SK6812` squares on the `/theatre` `4×4` Tabletop Plinth), with full-board `/ws/dioramas/{usdz|glb|stl|3mf}?token=...` keepsake fabrication links on `/vr` and `/story`.
- **`PV1-` 5-Mile Sovereign Passport Reliquary Tokens:** Unpadded RFC 4648 §5 Base64URL frames (`16`-byte `<BBBBII4s>` header `[version=1, slotMask 0x01..=0x7F, stageFlags, milesMask 0x00..=0x1F, totalUjLe, issuedEpochMinLe, holderTag[4]]` + strictly ascending `slotId = 0..=6` `u16 LE` child-token entries across `IM`, `WS1`, `VC1`, `WB1`, `SP1`, `MP1`, and `DM1` + `4`-byte LE IEEE 802.3 CRC-32)—materialized offline as a rotating 3D 5-Mile Sovereign Reliquary & Astrolabe stage prop in `/vr?pv=...` and `/theatre?pv=...&plinth=virtual`, with `/ws/passports/{usdz|glb|stl|3mf}?token=...` keepsake fabrication links on `/vr` and `/story`.
- **`PV2-` Multi-Player Guild Convoy Charter Tokens:** Unpadded RFC 4648 §5 Base64URL frames (`20`-byte `<BBBBII4sI>` header + `2..=4` member records with distinct `a1..d4` square poses, callsigns, verified child tokens & `8`-byte FIPS 180-4 `SHA256("IM-PV2-WITNESS-v1|"...)` seals + optional embedded `DM1-` diorama + `8`-byte `SHA256("IM-PV2-CHARTER-v1|"...)` digest + `4`-byte LE IEEE 802.3 CRC-32, plus optional `.<ed25519_cosigs_b64url>` co-signatures)—materialized offline as a rotating 3D Multi-Banner Guild Standard & Formation Dais stage prop in `/vr?pv2=...` and `/theatre?pv2=...&plinth=virtual` (lighting each convoy member's `a1..d4` `SK6812` square), with `/ws/convoys/{usdz|glb|stl|3mf|charter.svg}?token=...` keepsake links on `/vr` and `/story`.
- **`TR1-` Deterministic Tournament & Guild Regatta Bracket Tokens:** Unpadded RFC 4648 §5 Base64URL frames (`24`-byte `<BBBBII4sIHh>` header + `4` or `8` seeded entrants on distinct `a1..d4` squares carrying verified `PV2-`/`PV1-`/`IM1-`/`IM2-`/`WS1-`/`VC1-`/`WB1-`/`SP1-`/`MP1-` tokens + `3` or `7` deterministic `12`-byte `<BBBBII>` bout records enforcing pairing topology, `sum(bout_uj) == total_bout_uj`, and `winner(last) == champion_seed_idx` + `8`-byte FIPS 180-4 `SHA256("IM-TR1-BRACKET-v1|"...)` digest + `4`-byte LE IEEE 802.3 CRC-32, plus optional `.<arbiter_sig_b64url>` `96`-byte arbiter signature)—materialized offline as a rotating 3D Championship Trophy Chalice & Bracket Obelisk stage prop in `/vr?tr1=...` and `/theatre?tr1=...&plinth=virtual` (highlighting the crowned `champion` pillar in radiant gold/cyan and lighting each entrant's `a1..d4` `SK6812` square), with `/ws/brackets/{usdz|glb|stl|3mf|wallchart.svg}?token=...` keepsake links on `/vr` and `/story`.
- **`RP1-` Bit-Exact Match & Verse Duel Replay Cartridge & `CFS1-` Air-Gap WebRTC Signal Tokens:** Unpadded RFC 4648 §5 Base64URL frames (`36`-byte `<BBBBIIQ4sIHHHH>` header encoding `shellTheme`, `mileDomain`, `actorCount`, `tickRateHz`, `winnerActor`, `milesMask`, `simSeed`, `totalUj`, `64`-bit `stateFingerprint`, `replayTag`, `totalFrames`, `rleCount`, `peakComboOrSpeed`, `finalScorePacked` + `1..=2` actors on distinct `a1..d4` squares + `rleCount` `4`-byte `<BBH>` RLE segments with `sum(holdFrames) == totalFrames` + `8`-byte FIPS 180-4 `SHA256("IM-RP1-CARTRIDGE-v1|"...)` digest + `4`-byte LE IEEE 802.3 CRC-32, plus optional `.<referee_sig_b64url>` `96`-byte referee signature) paired with `CFS1-` compact zero-server air-gap WebRTC DTLS/SCTP signaling tokens—materialized offline as a rotating 3D Brass Replay Cartridge & Mechanical Zoetrope Drum stage prop in `/vr?rp1=...` and `/theatre?rp1=...&plinth=virtual`, lighting actor squares (`a1..d4`) and driving `IMP1 v0.7.4` `p2p_sync` / `p2p_ack` peer plinth synchronization, with `/ws/replays/{usdz|glb|stl|3mf|storyboard.svg}?token=...` keepsake links on `/vr` and `/story`.
- **Spoken Sanctuary & *1001 Nights* Chronicler (`src/lib/spoken-portal.ts`):** Curated offline-first showcase on `/` for `CFW1` WebGPU worlds, `CFDR1` Kurosawa fight reels, `WS1` vinyl LPs, and *1001 Nights* `world: "sonnetman"` / `"waysong"` / `"chessfighter"` chronicle verses (`#tale=<motif>&seed=<N>`), hydrating live from `chessfighter.inspiredmile.com/ws/*` only after the COPPA age gate is cleared.
- **MCP Server (`cf-relay v4.1.0`, `23` MCP Tools) & SDK (`@inspiredmile/sdk v2.5.0`, `verifyRp1Token`, `exportReplayTo3mf`, `exportReplayStoryboardSvg`, `decodeCfs1SignalToken`, `verifyTr1Token`, `exportBracketTo3mf`, `exportBracketWallchartSvg`, `verifyPv2Token`, `exportConvoyTo3mf`, `exportConvoyCharterSvg`, `verifyPv1Token`, `exportPassportTo3mf`, `verifyDm1Token`, `exportDioramaTo3mf`, `verifyMp1Token`, `verifySp1Token` + `.USDZ` / `.GLB` / `.STL` / `.3MF` Exporters):**
  - **Live WebSocket MCP Endpoint:** `https://chessfighter.inspiredmile.com/ws/mcp` (`cf-relay v4.1.0`, `23` MCP tools including `verify_rp1_replay`, `verify_tr1_bracket`, `verify_pv2_convoy`, `verify_pv1_passport`, `export_4x4_diorama`, `verify_mp1_manuscript`, `verify_sp1_specimen` & `export_3d_blueprint_3mf` + Cloud Blueprint, Diorama, Passport, Convoy, Bracket & Replay Endpoints `/ws/blueprints/*`, `/ws/dioramas/*`, `/ws/passports/*`, `/ws/convoys/*`, `/ws/brackets/*` & `/ws/replays/{3mf|stl|usdz|glb|storyboard.svg}`, advertised at [`/.well-known/mcp.json`](https://sonnetman.inspiredmile.com/.well-known/mcp.json))
  - **LLM Discovery Manifest:** [`/llms.txt`](https://sonnetman.inspiredmile.com/llms.txt)
  - **TypeScript SDK & Docs:** `@inspiredmile/sdk` (`v2.5.0`, `verifyRp1Token`, `exportReplayTo3mf`, `exportReplayStoryboardSvg`, `decodeCfs1SignalToken`, `verifyTr1Token`, `exportBracketTo3mf`, `exportBracketWallchartSvg`, `verifyPv2Token`, `exportConvoyTo3mf`, `exportConvoyCharterSvg`, `verifyPv1Token`, `exportPassportTo3mf`, `verifyDm1Token`, `exportDioramaTo3mf`, `verifyMp1Token`, `verifySp1Token`, `exportBlueprintTo3mf`, `exportBlueprintToStl`, `exportBlueprintToUsdz`, `exportBlueprintToGlb`) — see [https://inspiredmile.com/developers](https://inspiredmile.com/developers)

---

## Repository Layout

```text
inspired-mile-web/
├── public/                     # Static assets, fonts, icons, sw.js, llms.txt, .well-known/mcp.json
├── src/
│   ├── components/             # Astro UI & localization components (T.astro)
│   ├── i18n/                   # 16-locale core strings + lazy-loaded page areas (home, story, viewer, ...)
│   ├── layouts/                # BaseLayout.astro (COPPA age gate, passkey/email auth, 16-locale nav)
│   ├── lib/
│   │   ├── verse/              # Deterministic seeded poetic duel engine, 16-lang packs, sound & stem tables
│   │   ├── voice/              # Clean English G2P (CMU + NRL 7948) for Kokoro-82M TTS
│   │   ├── xr/                 # Babylon.js WebXR Theatre stage, IMP1 Smart Plinth, 6x6 CF-TAG optical vision & CJK/RTL text wrapper
│   │   ├── spoken-portal.ts    # CFW1, CFDR1, WS1 LP & 1001 Nights Cross-Mile portal
│   │   ├── story-mode.ts       # 5-Act campaign + offline IM1/IM2/WS1 token decoder
│   │   ├── vr-crossmile.ts     # Pure /vr Cross-Mile URL/hash parser & 9-motif lighting palettes
│   │   └── vr-engine.ts        # Babylon.js WebXR 3D Card Gallery & stage resonance engine
│   └── pages/                  # Static Astro routes (/, /battle, /story, /vr, /theatre, /multiplayer, ...)
├── backend/                    # Rust 1.100 (Axum + SQLx + Postgres) API, online duel engine & /api/v1/digicards
├── tests/                      # Playwright E2E suites (COPPA third-party gate, 16-locale i18n, RTL, XR, 5-device)
└── docs/                       # Design dossier, language provenance, model evals & economy specs
```

---

## Build, Verification & Deployment (Remote `Studio` Workflow)

Heavy builds, Vitest suites, Cargo builds, and Playwright browser runs execute on the remote Apple Silicon **Studio** build host via `~/kani-logs/remote/rb` (never on the local dev Mac):

```bash
RB='export PATH=$HOME/.cargo/bin:/opt/homebrew/bin:$PATH;'

# 1. Run the Vitest unit & 16-language mechanical quality suites on Studio
~/kani-logs/remote/rb /Users/dcharlot/data-share/vibe-coding/inspired-mile-web -- "$RB npx vitest run"

# 2. Build production static bundle + run the zero-espeak verification gate
~/kani-logs/remote/rb /Users/dcharlot/data-share/vibe-coding/inspired-mile-web -- "$RB npm run build"

# 3. Run Playwright E2E gates (COPPA zero pre-age-gate requests, 16-locale i18n, RTL, 5-device & WebXR)
~/kani-logs/remote/rb /Users/dcharlot/data-share/vibe-coding/inspired-mile-web -- \
  "$RB npx playwright test tests/third-party.spec.ts tests/pages-i18n.spec.ts tests/english-pages-rtl.spec.ts tests/card-text.spec.ts tests/multi-device-and-vr.spec.ts"

# 4. Run Rust backend unit & golden-vector verse parity tests
~/kani-logs/remote/rb /Users/dcharlot/data-share/vibe-coding/inspired-mile-web -- \
  "$RB cd backend && cargo test --release"

# 5. Sync verified dist/ from Studio and deploy prebuilt static bundle
rsync -az --delete \
  dcharlot@100.100.141.123:/Volumes/macos_4TB_external_1/wai-build/wt/inspired-mile-web/dist/ \
  /Users/dcharlot/data-share/vibe-coding/inspired-mile-web/dist/

CLOUDSDK_METRICS_ENVIRONMENT="${CLOUDSDK_METRICS_ENVIRONMENT:+$CLOUDSDK_METRICS_ENVIRONMENT }datacloud.antigravity" \
  /Users/dcharlot/data-share/vibe-coding/site-ops/deploy/deploy.sh --prebuilt sonnetman
```

---

## License & Attribution

Copyright © Voyage Tracable, LLC (DBA Inspired Mile), Sarasota, FL. Third-party open-source software, linguistic datasets, fonts, and model weights are governed by their respective licenses documented at [`/credits`](https://sonnetman.inspiredmile.com/credits) and in `public/licenses/THIRD-PARTY-NOTICES.txt`.

/* Roadmap 2.0 (December 2026) — Starithm as a research assistant.
 *
 * Six platform layers, each item placed relative to the frontier:
 *   held     shipped and running today
 *   crossing actively being built
 *   ahead    not started; ordered by what it depends on
 *
 * Layers are ordered bottom-up: nothing in a later layer works until the one before it holds.
 * 2.0 changed the shape, not the foundations: answers, analysis and the researcher's own workflow now lead the
 * plan, and trust / provenance became its own layer. ROADMAP_VERSION and VERSION_CHANGES feed the masthead.
 */

export type RoadmapStatus = 'held' | 'crossing' | 'ahead';
export type RoadmapCategory = 'feature' | 'improvement' | 'infrastructure';

export interface RoadmapArea {
  key: string;
  name: string;
  depth: string;
  note: string;
}

export interface RoadmapItem {
  id: string;
  area: string;
  status: RoadmapStatus;
  category: RoadmapCategory;
  title: string;
  description: string;
}

export const ROADMAP_VERSION = { label: '2.0', date: 'December 2026' };

/** What 2.0 changed from the first roadmap, in the masthead. */
export const VERSION_CHANGES: string[] = [
  'Starithm is now built as a research assistant: answers traced to their Circular, analysis you run yourself, and tools that fit into how you already work.',
  'Trust and provenance became their own layer: every value keeps its source sentence, and accuracy is measured, not assumed.',
  'Shipped since 1.0: the Starithm MCP server, the open-source Starithm Toolkit, event briefings, position queries, alerts you define, and Circular drafts.',
];

export const AREAS: RoadmapArea[] = [
  { key: 'record', depth: 'LAYER 01', name: 'Ingestion & the Record',
    note: 'Alerts in, normalised, extracted and resolved to one record per event, fast enough to act on. Everything else depends on this being right.' },
  { key: 'trust', depth: 'LAYER 02', name: 'Trust & Provenance',
    note: 'An assistant is only as useful as it is checkable: every value traced to its sentence, disagreements kept, accuracy measured.' },
  { key: 'read', depth: 'LAYER 03', name: 'Reading the Record',
    note: 'Making the accumulated record legible to people and machines: summaries, search, the sky, and pages agents can read.' },
  { key: 'answers', depth: 'LAYER 04', name: 'Answers for Researchers',
    note: 'The research assistant itself: ask about an event, a position or a stretch of time, in plain language or from your own AI assistant, and get answers nobody else gives, each one cited.' },
  { key: 'analysis', depth: 'LAYER 05', name: 'Analysis You Can Run',
    note: 'Science computed from the record, on our side or on your own machine with open tools: light curves, afterglow models, extinction, figures.' },
  { key: 'workflow', depth: 'LAYER 06', name: 'In Your Workflow',
    note: 'Meeting researchers where they already work: alerts, Circular drafts, contributed observations, exports.' },
];

export const ROADMAP_ITEMS: RoadmapItem[] = [
  // ── 01 Ingestion & the Record ──
  { id: '1', area: 'record', status: 'held', category: 'infrastructure',
    title: 'Real-Time Multi-Instrument Ingestion',
    description: 'Live ingestion from GCN across gamma-ray, X-ray, gravitational-wave, neutrino and fast-radio-burst instruments — Fermi GBM and LAT, Swift, Einstein Probe, SVOM, LIGO-Virgo-KAGRA, IceCube, Super-Kamiokande, CHIME and DSA-110 — with each mission\'s own alert format normalised into one common event model.' },
  { id: '2', area: 'record', status: 'held', category: 'infrastructure',
    title: 'Measurement Extraction from GCN Circulars',
    description: 'Structured measurements pulled automatically from the free text of GCN Circulars and Astronomer\'s Telegrams: positions, photometry, fluence, peak flux, spectral parameters, T90 and redshift, with the telescopes, observers and institutions reporting them. Extraction is automated end to end — nothing is hand-curated.' },
  { id: '3', area: 'record', status: 'held', category: 'infrastructure',
    title: 'One Unified Record Per Event',
    description: 'A single record per event, assembled as alerts arrive: every notice, every linked Circular with how the link was made, the best available position, and each name the event is known by.' },
  { id: '41', area: 'record', status: 'crossing', category: 'infrastructure',
    title: 'Circulars in Minutes, Not Hours',
    description: 'A live lane that processes each new Circular as it arrives — stored within seconds, its values extracted and on the event record in about two minutes — instead of waiting for a periodic batch. Running for new Circulars now; the archive backfill is moving onto the same lane next.' },
  { id: '13', area: 'record', status: 'crossing', category: 'infrastructure',
    title: 'Event Identity Resolution',
    description: 'The rule that decides what counts as a single event, as an explicit, tested and versioned set of per-instrument rules. An unrecognised alert format becomes a visible low-confidence decision instead of a silent guess.' },
  { id: '21', area: 'record', status: 'crossing', category: 'improvement',
    title: 'Measurements That Keep Their Context',
    description: 'Every value is its own row — object, band, unit, time since trigger, detection or limit, instrument and source sentence — with units put on one footing beside the original and every conversion assumption stated. Older Circulars are being re-extracted into this form.' },
  { id: '40', area: 'record', status: 'crossing', category: 'feature',
    title: 'Burst Properties and Energetics for Every Event',
    description: 'Duration, fluence, peak flux, spectral index and peak energy from every instrument that reported them, side by side, plus one chosen isotropic energy, redshift and rest-frame peak energy per event, so questions across bursts become a query over the whole record.' },
  { id: '17', area: 'record', status: 'crossing', category: 'infrastructure',
    title: 'Ingestion Health & Monitoring',
    description: 'Making silent failures loud: one chart per instrument stream, rejected generations recorded with their reason, and leading indicators tracked — stream gaps, model fallbacks, records going stale.' },
  { id: '18', area: 'record', status: 'crossing', category: 'infrastructure',
    title: 'Broader X-ray Coverage',
    description: 'Closing the largest remaining gaps in wavelength coverage: MAXI X-ray transients, and Swift\'s primary gamma-ray positions and arcsecond X-ray afterglow positions.' },

  // ── 02 Trust & Provenance ──
  { id: '42', area: 'trust', status: 'held', category: 'improvement',
    title: 'Every Number Traced to Its Sentence',
    description: 'Each extracted value carries the exact sentence it came from and a link to its Circular, and a value that cannot be found in its sentence is dropped. Answers, briefings and tool results cite the Circular for every number they give.' },
  { id: '43', area: 'trust', status: 'held', category: 'improvement',
    title: 'One Clock for Every Observation',
    description: 'Circulars count "time since trigger" from whichever trigger they knew — GRB 261007A\'s reports span three triggers over an hour apart. Every observation is now placed on the record\'s own T0, from its UTC time or from the trigger its Circular counted from, and limits that a simultaneous detection contradicts are marked as frame depths rather than used as limits.' },
  { id: '19', area: 'trust', status: 'crossing', category: 'feature',
    title: 'Where the Record Disagrees',
    description: 'Different teams report different redshifts, positions and energies for the same event. Every localisation is listed with the one in use marked, disagreeing redshifts are flagged, and each chosen value keeps the others beside it. Next: stating why one value was preferred.' },
  { id: '22', area: 'trust', status: 'crossing', category: 'improvement',
    title: 'Measured Extraction Accuracy',
    description: 'Accuracy as a number, not an impression: extracted redshifts already checked against independent catalogues (96–99.5% agreement), and a fixed, human-checked evaluation set for every other value type, with past failures kept as regression cases.' },
  { id: '28', area: 'trust', status: 'ahead', category: 'improvement',
    title: 'An Open Benchmark for Circular Extraction',
    description: 'A labelled reference corpus of Circulars and Telegrams the whole field can use to compare extraction methods, built with the other groups working on this problem.' },
  { id: '20', area: 'trust', status: 'ahead', category: 'feature',
    title: 'Versioned Records & Citable DOIs',
    description: 'An event record keeps changing for weeks after the trigger. Every parameter change kept as an immutable revision, with significant changes minting a persistent DOI, so a paper can cite the record as it stood on a given date.' },

  // ── 03 Reading the Record ──
  { id: '5', area: 'read', status: 'held', category: 'feature',
    title: 'AI Event Summaries',
    description: 'A headline, significance rating and narrative summary for every event, written from all its notices and Circulars, refreshed as the record grows, and checked by deterministic quality guards before publication.' },
  { id: '7', area: 'read', status: 'held', category: 'feature',
    title: 'Circulars Archive Search',
    description: 'Search and browse the GCN Circulars archive by date range, instrument, alert type and event, with the extracted measurements shown alongside the original text.' },
  { id: '8', area: 'read', status: 'held', category: 'feature',
    title: 'Interactive Celestial Sphere',
    description: 'A 3D sky map of every detected event by position, messenger and significance — rotate to explore, click through to the full event record.' },
  { id: '10', area: 'read', status: 'held', category: 'infrastructure',
    title: 'Machine-Readable Event Pages',
    description: 'Every event and article page served as fully rendered HTML with structured scientific metadata, so search engines and AI tools read the science itself, plus a machine-readable index of the platform for agents.' },
  { id: '9', area: 'read', status: 'held', category: 'feature',
    title: 'Automated Research Writing',
    description: 'Accessible summaries of new preprints in high-energy and gravitational-wave astrophysics, and narrative articles for the most active events from their own alert and Circular history.' },

  // ── 04 Answers for Researchers ──
  { id: '44', area: 'answers', status: 'held', category: 'feature',
    title: 'Starithm MCP Server',
    description: 'The whole record inside your own AI assistant (Claude, ChatGPT, Cursor and other MCP clients): find events, read Circulars, pull every reported value with its quote, search by position, fit light curves and draft Circulars, every answer citing its source. Listed on the official MCP registry.' },
  { id: '23', area: 'answers', status: 'held', category: 'feature',
    title: 'Ask Evren: Questions Answered From the Record',
    description: 'Ask in plain language about an event, an instrument or a stretch of time, and get an answer written only from Circulars, Telegrams and event records, every sentence citing its source and anything untraceable removed.' },
  { id: '45', area: 'answers', status: 'held', category: 'feature',
    title: 'Event Briefings',
    description: 'One answer to "an alert came in — what is it, and should I follow it?": the event, its best position and where it came from, the key values so far, who has looked in each band and what they found, and what nobody has reported yet.' },
  { id: '46', area: 'answers', status: 'held', category: 'feature',
    title: 'Position and Time as the Query',
    description: 'Researchers bring a position and a time, not our event. Give coordinates and a window and see which events cover the spot — error regions and gravitational-wave sky maps with the credible level there — and the optical transients seen nearby, from the MCP or a public coordinate page that brokers link to.' },
  { id: '47', area: 'answers', status: 'held', category: 'feature',
    title: 'Distance and Milky Way Extinction',
    description: 'For any event, the Galactic dust extinction along the line of sight and the distance implied by its redshift, with every input stated and the method spelled out.' },
  { id: '32', area: 'answers', status: 'held', category: 'feature',
    title: 'Catalogue Cross-Reference',
    description: 'What is already known at the position, recorded as the event arrives: catalogued gamma-ray and TeV sources in the error region that flag a crowded field or a known variable emitter.' },
  { id: '15', area: 'answers', status: 'crossing', category: 'feature',
    title: 'Optical Counterpart Candidates',
    description: 'Optical transients from the brokers inside each event\'s localisation, with separation, timing relative to the trigger, host context and classification shown for each.' },
  { id: '14', area: 'answers', status: 'crossing', category: 'feature',
    title: 'Multi-Messenger Association',
    description: 'Connecting gravitational-wave, gamma-ray, neutrino, X-ray and optical detections of the same source: spatial and temporal filtering, a statistical false-alarm screen, then verification of each pair with a confidence score and a stated reason.' },
  { id: '48', area: 'answers', status: 'ahead', category: 'feature',
    title: 'Candidate Ranking for Any Region',
    description: 'For a gravitational-wave or neutrino region and a time, the transients there ranked by how likely each is to be the counterpart — every factor shown separately, rules and model both visible, and labelled provisional.' },
  { id: '49', area: 'answers', status: 'ahead', category: 'feature',
    title: 'How Does This Event Compare?',
    description: 'An event placed among its peers on the record — energy, duration, redshift, afterglow brightness — and a spectroscopy log per event, so "is this unusual?" has an answer with numbers.' },
  { id: '50', area: 'answers', status: 'ahead', category: 'improvement',
    title: 'Show the Query Behind Every Answer',
    description: 'Each answer shows exactly what was asked of the record and how to cite it, so a result can be reproduced rather than trusted.' },
  { id: '31', area: 'answers', status: 'ahead', category: 'infrastructure',
    title: 'Statistical Association & Publishing Back',
    description: 'Association scoring that combines angular separation and arrival-time delay statistically, with confirmed associations published back to the community\'s alert network.' },
  { id: '36', area: 'answers', status: 'ahead', category: 'feature',
    title: 'Joint Multi-Messenger Inference',
    description: 'Joint Bayesian inference over gravitational-wave posteriors and kilonova light curves for confirmed multi-messenger events. The highest science value on this list, and correspondingly the furthest out.' },

  // ── 05 Analysis You Can Run ──
  { id: '51', area: 'analysis', status: 'held', category: 'feature',
    title: 'Starithm Toolkit — Open-Source Local Analysis',
    description: 'A BSD-licensed Python package and local MCP server for analysis on your own machine: load photometry from Starithm or your own files, correct for Galactic extinction, fit power-law decays and physical afterglow models, compute k-corrections and host offsets, index your FITS files, and make publication figures. On PyPI and archived on Zenodo with a DOI.' },
  { id: '29', area: 'analysis', status: 'crossing', category: 'feature',
    title: 'Optical Afterglow Light Curves',
    description: 'Every magnitude, flux and limit reported across an event\'s Circulars assembled into one light curve on one clock, with a decay fit and its uncertainties — available through the MCP and the toolkit today; the interactive plot on the event page is next.' },
  { id: '30', area: 'analysis', status: 'ahead', category: 'feature',
    title: 'Classifying Afterglow Behaviour',
    description: 'Fading, plateau, rebrightening: the trend Circulars describe in prose becomes a structured property of the event, with the evidence behind it.' },
  { id: '27', area: 'analysis', status: 'ahead', category: 'feature',
    title: 'How the Localisation Converged',
    description: 'Because every intermediate alert is kept, the error region\'s convergence from tens of degrees to arcseconds can be shown as it actually happened.' },
  { id: '26', area: 'analysis', status: 'ahead', category: 'feature',
    title: 'Our Own Science Figures',
    description: 'Figures generated from public mission data: localisation credible regions, instrument geometry, all-sky context and multi-detector light curves, produced as the data arrives after a trigger.' },

  // ── 06 In Your Workflow ──
  { id: '52', area: 'workflow', status: 'held', category: 'feature',
    title: 'Alerts You Define',
    description: 'Describe what you care about — the kind of event, how well it is localised, whether an optical counterpart was reported — and get an email the moment a matching event arrives, or a daily digest.' },
  { id: '53', area: 'workflow', status: 'held', category: 'feature',
    title: 'Draft a GCN Circular From Your Observations',
    description: 'Give your own photometry and get a Circular draft in GCN\'s usual form, with the right Circulars cited and extinction stated, plus a comparison of your numbers against everything already reported. Always a draft: you edit and submit it yourself.' },
  { id: '35', area: 'workflow', status: 'held', category: 'feature',
    title: 'Contributed Observations & Discussion',
    description: 'Post an observation, a correction or a note directly onto an event record, attributed to you, so a follow-up that never becomes a Circular still has somewhere to live.' },
  { id: '54', area: 'workflow', status: 'ahead', category: 'feature',
    title: 'Alerts Where Your Team Talks',
    description: 'Your alert rules delivered to Slack or Discord, and a module for your team\'s TOM or SkyPortal when a team asks for it.' },
  { id: '24', area: 'workflow', status: 'ahead', category: 'infrastructure',
    title: 'Data Export',
    description: 'A per-event download of every measurement in its reported and normalised units, once extraction accuracy is published for each value type.' },
  { id: '25', area: 'workflow', status: 'ahead', category: 'feature',
    title: 'Published Science on Every Event',
    description: 'Each event record links the refereed papers that came out of it, so the page stays useful years after the alert.' },
  { id: '39', area: 'workflow', status: 'ahead', category: 'feature',
    title: 'Installable App & Push Notifications',
    description: 'An installable mobile app with push notifications for the alerts you define.' },
];

export const STATUS_LABEL: Record<RoadmapStatus, string> = {
  held: 'Held',
  crossing: 'Crossing',
  ahead: 'Ahead',
};

export const STATUS_LEGEND: Array<{ status: RoadmapStatus; text: string }> = [
  { status: 'held', text: 'Held — running today' },
  { status: 'crossing', text: 'Being crossed now' },
  { status: 'ahead', text: 'Ahead, unwalked' },
];

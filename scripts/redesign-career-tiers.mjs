import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'public/data');

const ROMANS = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
  'XIX',
  'XX',
];

// Canonical monotonic Tier 1–20 balance table
const TIER_SPEC = {
  1:  { salary:   2800, rep: 10, years: 1, perf: 12, risk: 8 },
  2:  { salary:   4600, rep: 18, years: 1, perf: 18, risk: 10 },
  3:  { salary:   7200, rep: 26, years: 1, perf: 24, risk: 12 },
  4:  { salary:  10500, rep: 34, years: 2, perf: 30, risk: 14 },
  5:  { salary:  14500, rep: 40, years: 2, perf: 35, risk: 16 },
  6:  { salary:  20500, rep: 46, years: 2, perf: 40, risk: 18 },
  7:  { salary:  27500, rep: 52, years: 2, perf: 44, risk: 20 },
  8:  { salary:  36000, rep: 57, years: 2, perf: 48, risk: 22 },
  9:  { salary:  46000, rep: 62, years: 2, perf: 52, risk: 24 },
  10: { salary:  58000, rep: 66, years: 2, perf: 56, risk: 25 },
  11: { salary:  72000, rep: 70, years: 2, perf: 59, risk: 26 },
  12: { salary:  86000, rep: 74, years: 3, perf: 62, risk: 28 },
  13: { salary: 102000, rep: 78, years: 3, perf: 65, risk: 29 },
  14: { salary: 122000, rep: 82, years: 3, perf: 68, risk: 30 },
  15: { salary: 158000, rep: 85, years: 3, perf: 72, risk: 31 },
  16: { salary: 196000, rep: 88, years: 3, perf: 76, risk: 32 },
  17: { salary: 240000, rep: 90, years: 3, perf: 80, risk: 33 },
  18: { salary: 292000, rep: 92, years: 4, perf: 84, risk: 34 },
  19: { salary: 352000, rep: 94, years: 4, perf: 87, risk: 35 },
  20: { salary: 424000, rep: 96, years: 0, perf: 90, risk: 36 },
};

const NON_POLITICAL_FACTIONS = new Set([
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'bounty_hunters_guild',
  'black_sun',
  'jedi_order',
  'sith_order',
  'mandalorians',
]);

function stableHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getBandLabel(tier) {
  if (tier >= 20) return 'Eternal Supremacy';
  if (tier >= 15) return 'Supremacy';
  if (tier === 14) return 'Threshold';
  if (tier >= 6) return 'Preserve';
  return 'Local';
}

function detectTrack(job) {
  const txt = `${job.id} ${job.title} ${job.faction}`.toLowerCase();
  if (job.requirements?.force?.requiredSensitive || /jedi|sith|inquisitor|padawan|acolyte|holocron|force_/.test(txt)) {
    return 'force';
  }
  if (/hutt|crimson|pyke|black_sun|bounty|smuggl|cartel|syndicate|underlord|vigo|spice|kajidic/.test(txt)) {
    return 'syndicate';
  }
  if (
    !NON_POLITICAL_FACTIONS.has(job.faction) &&
    (job.id.includes('_pol_') ||
      /_(senat|chancellor|moff|governor|minister|ambassador|vizier|chief_of_state|head_of_state|high_chair|parliament|legislat|diplomat)/.test(txt) ||
      /senator|chancellor|moff|governor|minister|ambassador|vizier|legislat|diplomat|magistrate|mayor|council chair|chief of state|head of state|prefect/.test(txt))
  ) {
    return 'senate';
  }
  if (/trooper|commander|admiral|general|marshal|captain|lieutenant|sergeant|colonel|major|pilot|wing|fleet|legion|armada|war|guard|ranger|warrior|mand'alor|alor/.test(txt)) {
    return 'military';
  }
  return 'civic';
}

const TRACK_SALARY_MULT = {
  syndicate: 1.15,
  civic: 1.07,
  senate: 1.03,
  military: 0.99,
  force: 0.93,
};

// Carefully crafted high-command renames so NO Tier 1–14 title claims Supreme/Sovereign status
const EXACT_TITLE_REPLACEMENTS = [
  [/\bSupreme Constitutional Sovereign\b/gi, 'Constitutional High Chancellor'],
  [/\bSupreme Sovereign of the Eternal Alliance\b/gi, 'Grand Regent of the Eternal Alliance'],
  [/\bSupreme Sovereign of the Corporate Compact\b/gi, 'Grand Director of the Corporate Compact'],
  [/\bSupreme Sovereign\b/gi, 'Grand Regent'],
  [/\bSupreme Chancellor of the Galactic Republic\b/gi, 'Presiding Chancellor of the Galactic Republic'],
  [/\bSupreme Chancellor & Alliance High Commander\b/gi, 'Presiding Chancellor & Alliance High Commander'],
  [/\bSupreme Chancellor of Imperial Moffs\b/gi, 'Presiding Chancellor of Imperial Moffs'],
  [/\bSupreme Chancellor & Tetan Protector\b/gi, 'Presiding Chancellor & Tetan Protector'],
  [/\bFirst Supreme Chancellor\b/gi, 'First Presiding Chancellor'],
  [/\bSupreme Chancellor\b/gi, 'Presiding Chancellor'],
  [/\bMand'alor — Sole Sovereign of the Clans\b/gi, "Mand'alor — First Rally-Master of the Clans"],
  [/\bGrand Rally-Sovereign of the Clans\b/gi, 'Grand Rally-Master of the Clans'],
  [/\bSovereign Overlord of Black Sun\b/gi, 'High Overlord of Black Sun'],
  [/\bSovereign Keeper of the Living Force\b/gi, 'Grand Keeper of the Living Force'],
  [/\bSovereign Starship Design Magnate\b/gi, 'Premier Starship Design Magnate'],
  [/\bSovereign Galactic Commerce Tycoon\b/gi, 'Premier Galactic Commerce Tycoon'],
  [/\bHigh Chair of the Sovereign Neutral Coalition\b/gi, 'High Chair of the Independent Neutral Coalition'],
  [/\bGrand Sovereign Chairman\b/gi, 'Grand Executive Chairman'],
  [/\bGrand Sovereign Arbiter\b/gi, 'Grand High Arbiter'],
  [/\bCSA Sovereign Audit Clerk\b/gi, 'CSA Senior Audit Clerk'],
  [/\bSovereign Colony Magistrate\b/gi, 'High Colony Magistrate'],
  [/\bSovereign Baron of the Hyperlanes\b/gi, 'Premier Baron of the Hyperlanes'],
  [/\bSovereign Patron of Planetary Guilds & Arts\b/gi, 'Premier Patron of Planetary Guilds & Arts'],
  [/\bSupreme Moguls of the Grand Kajidic Council\b/gi, 'Grand Moguls of the Grand Kajidic Council'],
  [/\bSupreme Architect of Crimson Dawn\b/gi, 'Chief Architect of Crimson Dawn'],
  [/\bSupreme Majordomo of the Pyke Syndicate\b/gi, 'High Majordomo of the Pyke Syndicate'],
  [/\bSupreme Grandmaster of the Bounty Guild\b/gi, 'First Grandmaster of the Bounty Guild'],
  [/\bSupreme Imperial Inquisitor\b/gi, 'High Imperial Inquisitor'],
  [/\bSupreme Megacorp Director\b/gi, 'Chief Megacorp Director'],
  [/\bSupreme Shadow Underlord\b/gi, 'High Shadow Underlord'],
  [/\bSupreme Whisper-Lord\b/gi, 'High Whisper-Lord'],
  [/\bSupreme Factor\b/gi, 'Chief Factor'],
  [/\bSupreme Vigo\b/gi, 'First Vigo'],
  [/\bSupreme Arbiter\b/gi, 'High Arbiter'],
  [/\bSupreme Ground Protector\b/gi, 'High Ground Protector'],
  [/\bSupreme Commander\b/gi, 'High Commander'],
  [/\bSupreme General\b/gi, 'High General'],
  [/\bSupreme Admiral\b/gi, 'First Admiral'],
  [/\bSupreme Field Marshal\b/gi, 'High Field Marshal'],
  [/\bSupreme Army General\b/gi, 'High Army General'],
  [/\bSupreme Warlord\b/gi, 'High Warlord'],
  [/\bSupreme Medical Corps Physician\b/gi, 'Chief Medical Corps Physician'],
];

function renamePreSupremacyTitle(title) {
  let out = title;
  for (const [rx, rep] of EXACT_TITLE_REPLACEMENTS) {
    out = out.replace(rx, rep);
  }
  out = out.replace(/\bSupreme\b/gi, 'High').replace(/\bSovereign\b/gi, 'Premier');
  return out.replace(/\s{2,}/g, ' ').trim();
}

function cleanPreSupremacyDescription(desc) {
  if (typeof desc !== 'string') return desc;
  return desc
    .replace(/Tier XII Sovereign Appointment/gi, 'High Command Appointment')
    .replace(/Tier XIII Sovereign Appointment/gi, 'Senior High Command Appointment')
    .replace(/Tier XIV Sovereign Appointment/gi, 'Threshold Command Appointment')
    .replace(/\bSupreme Chancellor\b/gi, 'Presiding Chancellor')
    .replace(/\bSovereign Appointment\b/gi, 'Senior Appointment');
}

const BRIDGE_RANK_TITLES = {
  military: {
    2: 'Senior Trooper',
    3: 'Corporal',
    4: 'Sergeant',
    5: 'Lieutenant',
    6: 'Sector Captain',
    7: 'Major',
    8: 'Commander',
    9: 'Senior Commander',
    10: 'Colonel',
    11: 'Commodore',
    12: 'Line General',
    13: 'Theater Marshal',
    14: 'High Strategic Marshal',
    15: 'Sovereign War-Marshal',
    16: 'Grand Hegemon Marshal',
    17: 'Citadel Fleet Sovereign',
    18: 'Dynastic High Marshal',
    19: 'Ascendant War Sovereign',
  },
  senate: {
    2: 'Junior Attaché',
    3: 'Legislative Officer',
    4: 'Committee Clerk',
    5: 'Senior Envoy',
    6: 'Regional Representative',
    7: 'Subcommittee Chair',
    8: 'Senior Senator',
    9: 'First Delegate',
    10: 'Cabinet Minister',
    11: 'Vice Chancellor',
    12: 'Presiding Minister',
    13: 'Arch-Delegate',
    14: 'Constitutional Chancellor',
    15: 'Sovereign Protector',
    16: 'Suzerain Chancellor',
    17: 'Citadel High Regent',
    18: 'Dynastic Sovereign',
    19: 'Ascendant Regent',
  },
  force: {
    2: 'Initiate',
    3: 'Senior Apprentice',
    4: 'Adept',
    5: 'Field Knight',
    6: 'Senior Knight',
    7: 'Sanctum Sentinel',
    8: 'Master-Elect',
    9: 'Order Master',
    10: 'Senior Master',
    11: 'Council Seeker',
    12: 'High Archivist',
    13: 'Grand Preceptor',
    14: 'Threshold Luminary',
    15: 'Sovereign Ascendant',
    16: 'Grand Force Sovereign',
    17: 'Holocron Hegemon',
    18: 'Dynastic Luminary',
    19: 'Mythic Sovereign',
  },
  syndicate: {
    2: 'Runner',
    3: 'Fixer',
    4: 'Enforcer',
    5: 'Crew Boss',
    6: 'Sector Broker',
    7: 'Lieutenant',
    8: 'Quartermaster',
    9: 'Capo',
    10: 'Consigliere',
    11: 'Underboss',
    12: 'Cartel Arbiter',
    13: 'High Syndicate Baron',
    14: 'Threshold Kingpin',
    15: 'Sovereign Crime Lord',
    16: 'Shadow Hegemon',
    17: 'Outer Rim Suzerain',
    18: 'Dynastic Patriarch',
    19: 'Ascendant Shadow Sovereign',
  },
  civic: {
    2: 'Associate',
    3: 'Specialist',
    4: 'Senior Specialist',
    5: 'Lead Analyst',
    6: 'Division Manager',
    7: 'Regional Lead',
    8: 'Director',
    9: 'Senior Director',
    10: 'Vice President',
    11: 'Executive Officer',
    12: 'High Director',
    13: 'Consortium Chair',
    14: 'Threshold Chancellor',
    15: 'Sovereign Magnate',
    16: 'Galactic Hegemon',
    17: 'Treasury Suzerain',
    18: 'Dynastic Patron',
    19: 'Ascendant Magnate',
  },
};

function makeBridgeTitle(sourceJob, targetJob, tier, track) {
  const rankWord = BRIDGE_RANK_TITLES[track]?.[tier] ?? BRIDGE_RANK_TITLES.civic[tier] ?? `Tier ${ROMANS[tier]} Officer`;
  const rankTokens = new Set(rankWord.toLowerCase().split(/[\s—-]+/).filter(Boolean));
  const cleanTarget = tier <= 14 ? renamePreSupremacyTitle(targetJob.title) : targetJob.title;
  const words = cleanTarget
    .split(/\s+/)
    .map((w) => w.replace(/[,:;—-]+$/, '').trim())
    .filter(
      (w) =>
        w.length > 2 &&
        !/^(the|and|for|with|from|tier|high|grand|first|senior|chief|supreme|sovereign|master|knight|enforcer|director|minister|chancellor|lord)$/i.test(w) &&
        !rankTokens.has(w.toLowerCase())
    );
  const tag = words.slice(-2).join(' ').trim();
  const candidate = tag ? `${rankWord} (${tag})` : rankWord;
  return tier <= 14 ? renamePreSupremacyTitle(candidate) : candidate;
}

function dedupeExistingBridgeTitle(title) {
  if (!title.includes(' — ')) return title;
  const [lhs, rhs] = title.split(' — ');
  if (!rhs) return title;
  const lhsTokens = new Set(lhs.toLowerCase().split(/[\s-]+/).filter(Boolean));
  const cleanedRhs = rhs
    .split(/\s+/)
    .map((w) => w.replace(/[,:;—-]+$/, '').trim())
    .filter((w) => w.length > 2 && !lhsTokens.has(w.toLowerCase()))
    .slice(-2)
    .join(' ')
    .trim();
  return cleanedRhs ? `${lhs} (${cleanedRhs})` : lhs;
}

function makeScaledStats(baseStats, tier, perfFallback) {
  const keys = baseStats && Object.keys(baseStats).length > 0 ? Object.keys(baseStats) : ['intellect', 'charisma'];
  const out = {};
  for (const k of keys) {
    out[k] = Math.max(8, Math.min(96, perfFallback + (k === 'forceLevel' ? -8 : 0)));
  }
  return out;
}

function normalizeJobStatsAndPay(job, isBridge) {
  const tier = Math.max(1, Math.min(20, job.rankTier));
  const spec = TIER_SPEC[tier];
  const track = detectTrack(job);
  const hashJitter = ((stableHash(job.id) % 9) - 4) * 0.012; // +/- 4.8%
  const salaryMult = (TRACK_SALARY_MULT[track] ?? 1.0) + hashJitter;
  const rawSalary = Math.round((spec.salary * salaryMult) / 100) * 100;
  job.salary = Math.max(1500, rawSalary);

  const bandLabel = getBandLabel(tier);
  job.rankLabel = `Tier ${ROMANS[tier]} · ${bandLabel}`;

  if (tier <= 14) {
    job.title = renamePreSupremacyTitle(job.title);
    job.description = cleanPreSupremacyDescription(job.description);
  }
  if (/_b\d+(?:_\d+)?$/.test(job.id)) {
    job.title = dedupeExistingBridgeTitle(job.title);
  }

  job.risk_level = spec.risk;
  if (!job.riskLevel || typeof job.riskLevel !== 'object') {
    job.riskLevel = {
      level: spec.risk >= 28 ? 'high' : spec.risk >= 18 ? 'moderate' : 'low',
      annualInjuryChance: Number((0.03 + tier * 0.006).toFixed(3)),
      annualFatalityChance: Number((0.002 + tier * 0.0005).toFixed(4)),
      notes: 'Elevated expectations and faction scrutiny accompany higher command.',
    };
  }

  if (!job.requirements || typeof job.requirements !== 'object') {
    job.requirements = {
      minAge: Math.min(45, 16 + Math.floor(tier * 1.3)),
      min_age: Math.min(45, 16 + Math.floor(tier * 1.3)),
      minFactionRep: spec.rep,
      reputation: spec.rep,
      education: tier >= 14 ? 'High Command Mandate' : tier >= 6 ? 'Senior Track Standing' : 'Basic Service',
      force_sensitivity: track === 'force',
      minStats: makeScaledStats({}, tier, spec.perf),
      force: { requiredSensitive: track === 'force' },
    };
  } else {
    const reqAge = Math.min(45, 16 + Math.floor(tier * 1.3));
    job.requirements.minAge = Math.min(job.requirements.minAge ?? reqAge, reqAge);
    job.requirements.min_age = job.requirements.minAge;
    const entryRep = job.id.endsWith('_jedi_padawan') ? Math.min(spec.rep, 10) : spec.rep;
    job.requirements.minFactionRep = entryRep;
    job.requirements.reputation = entryRep;
    if (isBridge || !job.requirements.minStats) {
      job.requirements.minStats = makeScaledStats(job.requirements.minStats, tier, spec.perf);
    } else {
      const scaled = {};
      for (const [k, v] of Object.entries(job.requirements.minStats)) {
        if (typeof v === 'number') {
          scaled[k] = Math.max(8, Math.min(96, Math.round(v * 0.35 + spec.perf * 0.65)));
        }
      }
      job.requirements.minStats = Object.keys(scaled).length > 0 ? scaled : makeScaledStats({}, tier, spec.perf);
    }
  }

  if (!job.promotionPath || typeof job.promotionPath !== 'object') {
    job.promotionPath = { nextJobId: null, yearsRequired: spec.years, minFactionRep: spec.rep };
  }
  job.promotionPath.yearsRequired = tier >= 20 ? 0 : spec.years;
  job.promotionPath.minFactionRep = Math.min(96, spec.rep);
  const perfStats = job.promotionPath.minPerformanceStats || job.requirements.minStats || { intellect: spec.perf, charisma: spec.perf };
  job.promotionPath.minPerformanceStats = makeScaledStats(perfStats, tier, Math.max(10, spec.perf - 2));
  if (job.id.endsWith('_civ_business_owner')) {
    job.promotionPath.nextJobId = null;
    job.promotionPath.yearsRequired = 0;
    job.promotion_path = null;
    if (!String(job.description || '').includes('player-run business')) {
      job.description = `${job.description || 'Independent commercial enterprise.'} (Special player-run business starter — expand through the Business panel.)`;
    }
  }
  job.promotion_path = job.promotionPath.nextJobId ?? null;
}

function processEraFile(fileName) {
  const fullPath = path.join(DATA_DIR, fileName);
  const originalJobs = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const byId = new Map(originalJobs.map((j) => [j.id, j]));
  const bridgeCache = new Map();
  const createdBridges = [];

  function ensureBridgeChain(sourceJob, targetJob, labelSeed) {
    const startTier = sourceJob.rankTier;
    const endTier = targetJob.rankTier;
    if (endTier - startTier <= 1) return targetJob.id;

    const track = detectTrack(sourceJob);
    const forceReq = Boolean(sourceJob.requirements?.force?.requiredSensitive || targetJob.requirements?.force?.requiredSensitive);
    const chainIds = [];

    for (let t = startTier + 1; t < endTier; t++) {
      const cacheKey = `${sourceJob.faction}|${track}|${forceReq ? 'f' : 'n'}|${targetJob.id}|${t}`;
      if (bridgeCache.has(cacheKey)) {
        chainIds.push(bridgeCache.get(cacheKey).id);
        continue;
      }

      const shortSeed = labelSeed ? `_${labelSeed}` : '';
      let bridgeId = `${sourceJob.id}${shortSeed}_b${t}`;
      let suffix = 2;
      while (byId.has(bridgeId)) {
        bridgeId = `${sourceJob.id}${shortSeed}_b${t}_${suffix++}`;
      }

      const bridgeJob = {
        id: bridgeId,
        title: makeBridgeTitle(sourceJob, targetJob, t, track),
        era: Array.isArray(sourceJob.era) ? [...sourceJob.era] : [fileName.replace(/^jobs_|\.json$/g, '')],
        faction: sourceJob.faction,
        rankTier: t,
        rankLabel: `Tier ${ROMANS[t]} · ${getBandLabel(t)}`,
        salary: TIER_SPEC[t].salary,
        risk_level: TIER_SPEC[t].risk,
        promotion_path: null,
        requirements: {
          minAge: Math.min(45, 16 + Math.floor(t * 1.3)),
          min_age: Math.min(45, 16 + Math.floor(t * 1.3)),
          minFactionRep: TIER_SPEC[t].rep,
          reputation: TIER_SPEC[t].rep,
          education: t >= 14 ? 'High Command Mandate' : t >= 6 ? 'Senior Track Standing' : 'Basic Service',
          force_sensitivity: forceReq,
          minStats: makeScaledStats(sourceJob.requirements?.minStats || targetJob.requirements?.minStats, t, TIER_SPEC[t].perf),
          force: {
            requiredSensitive: forceReq,
            ...(targetJob.requirements?.force?.minForceLevel
              ? { minForceLevel: Math.max(1, Math.round((targetJob.requirements.force.minForceLevel * t) / endTier)) }
              : {}),
          },
        },
        promotionPath: {
          nextJobId: null,
          yearsRequired: TIER_SPEC[t].years,
          minFactionRep: TIER_SPEC[t].rep,
          minPerformanceStats: makeScaledStats(sourceJob.requirements?.minStats || targetJob.requirements?.minStats, t, Math.max(10, TIER_SPEC[t].perf - 2)),
        },
        riskLevel: {
          level: TIER_SPEC[t].risk >= 28 ? 'high' : TIER_SPEC[t].risk >= 18 ? 'moderate' : 'low',
          annualInjuryChance: Number((0.03 + t * 0.006).toFixed(3)),
          annualFatalityChance: Number((0.002 + t * 0.0005).toFixed(4)),
          notes: `Intermediate ${getBandLabel(t).toLowerCase()} rank bridging ${sourceJob.title} toward ${tierSafeTitle(targetJob)}.`,
        },
        annualStatGrowth: sourceJob.annualStatGrowth
          ? { ...sourceJob.annualStatGrowth }
          : { intellect: Math.min(8, 2 + Math.floor(t / 3)), charisma: Math.min(8, 2 + Math.floor(t / 3)), morale: 4, factionRep: Math.min(8, 2 + Math.floor(t / 3)) },
        description: `Intermediate step on the ${getBandLabel(t)} ladder connecting ${sourceJob.title} toward ${tierSafeTitle(targetJob)}.`,
      };

      byId.set(bridgeId, bridgeJob);
      bridgeCache.set(cacheKey, bridgeJob);
      createdBridges.push(bridgeJob);
      chainIds.push(bridgeId);
    }

    for (let i = 0; i < chainIds.length; i++) {
      const bJob = byId.get(chainIds[i]);
      const nextId = i < chainIds.length - 1 ? chainIds[i + 1] : targetJob.id;
      bJob.promotionPath.nextJobId = nextId;
      bJob.promotion_path = nextId;
    }

    return chainIds[0];
  }

  function tierSafeTitle(job) {
    return job.rankTier <= 14 ? renamePreSupremacyTitle(job.title) : job.title;
  }

  // First normalize every original job's title, rankLabel, salary, tenure, rep, and stats
  for (const job of originalJobs) {
    normalizeJobStatsAndPay(job, false);
  }

  // Then bridge every nextJobId jump > 1 and every branchJobIds jump > 1
  for (const job of originalJobs) {
    if (job.id.endsWith('_civ_business_owner')) continue;
    const p = job.promotionPath;
    if (!p) continue;

    if (p.nextJobId && byId.has(p.nextJobId)) {
      const target = byId.get(p.nextJobId);
      if (target.rankTier - job.rankTier > 1) {
        const firstBridgeId = ensureBridgeChain(job, target, '');
        p.nextJobId = firstBridgeId;
        job.promotion_path = firstBridgeId;
      }
    }

    if (Array.isArray(p.branchJobIds) && p.branchJobIds.length > 0) {
      const nextBranches = [];
      for (let i = 0; i < p.branchJobIds.length; i++) {
        const bId = p.branchJobIds[i];
        const target = byId.get(bId);
        if (!target) continue;
        if (target.rankTier <= job.rankTier) {
          // Skip invalid lateral/downward branch link
          continue;
        }
        if (target.rankTier - job.rankTier > 1) {
          const firstBridgeId = ensureBridgeChain(job, target, `br${i + 1}`);
          if (!nextBranches.includes(firstBridgeId)) nextBranches.push(firstBridgeId);
        } else {
          if (!nextBranches.includes(bId)) nextBranches.push(bId);
        }
      }
      if (p.nextJobId && nextBranches.length > 0 && !nextBranches.includes(p.nextJobId)) {
        nextBranches.unshift(p.nextJobId);
      }
      p.branchJobIds = nextBranches;
      if (p.nextJobId == null && nextBranches.length > 0) {
        p.nextJobId = nextBranches[0];
        job.promotion_path = nextBranches[0];
      }
    }
  }

  // Normalize all created bridge jobs with track/jitter salary & labels
  for (const bJob of createdBridges) {
    normalizeJobStatsAndPay(bJob, true);
  }

  const allJobs = [...originalJobs, ...createdBridges];
  fs.writeFileSync(fullPath, JSON.stringify(allJobs, null, 2) + '\n', 'utf8');

  // Post-write audit
  const finalMap = new Map(allJobs.map((j) => [j.id, j]));
  let badJumps = 0;
  let badBranchJumps = 0;
  let badTitles = 0;
  const sums = {};
  const counts = {};
  for (const j of allJobs) {
    sums[j.rankTier] = (sums[j.rankTier] || 0) + j.salary;
    counts[j.rankTier] = (counts[j.rankTier] || 0) + 1;
    if (j.rankTier <= 14 && /\b(supreme|sovereign)\b/i.test(j.title)) badTitles++;
    const n = j.promotionPath?.nextJobId;
    if (n && finalMap.has(n) && finalMap.get(n).rankTier - j.rankTier > 1) badJumps++;
    for (const b of j.promotionPath?.branchJobIds || []) {
      if (finalMap.has(b) && finalMap.get(b).rankTier - j.rankTier > 1) badBranchJumps++;
    }
  }
  let inversions = 0;
  for (let t = 2; t <= 20; t++) {
    if (counts[t] && counts[t - 1] && sums[t] / counts[t] <= sums[t - 1] / counts[t - 1]) {
      inversions++;
    }
  }
  return {
    era: fileName.replace(/^jobs_|\.json$/g, ''),
    original: originalJobs.length,
    bridges: createdBridges.length,
    total: allJobs.length,
    badJumps,
    badBranchJumps,
    badTitles,
    inversions,
  };
}

const files = fs.readdirSync(DATA_DIR).filter((f) => f.startsWith('jobs_') && f.endsWith('.json')).sort();
const reports = files.map(processEraFile);
for (const r of reports) {
  console.log(
    `${r.era.padEnd(22)} orig:${String(r.original).padStart(3)} +bridges:${String(r.bridges).padStart(3)} =${String(r.total).padStart(4)}  badJumps:${r.badJumps} badBr:${r.badBranchJumps} badTitles:${r.badTitles} salInv:${r.inversions}`
  );
}
const totals = reports.reduce(
  (a, r) => ({
    orig: a.orig + r.original,
    bridges: a.bridges + r.bridges,
    total: a.total + r.total,
    badJumps: a.badJumps + r.badJumps,
    badBr: a.badBr + r.badBranchJumps,
    badTitles: a.badTitles + r.badTitles,
    inv: a.inv + r.inversions,
  }),
  { orig: 0, bridges: 0, total: 0, badJumps: 0, badBr: 0, badTitles: 0, inv: 0 }
);
console.log('TOTALS:', JSON.stringify(totals));

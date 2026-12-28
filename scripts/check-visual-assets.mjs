// Automated era-matched visual asset audit for Galactic Chronicle.
// Verifies all era banners, faction crests, and visualAtmosphere scene assets exist on disk and are non-empty.
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = process.cwd();
const errors = [];

function checkFile(relPath, label, minBytes = 1) {
  const cleaned = relPath.replace(/^\.\//, '');
  const full = path.resolve(root, cleaned);
  if (!existsSync(full)) {
    errors.push(`${label}: missing file ${cleaned}`);
    return;
  }
  const stat = statSync(full);
  if (!stat.isFile() || stat.size < minBytes) {
    errors.push(`${label}: expected a file of at least ${minBytes} bytes at ${cleaned}`);
  }
}

// 1. Audit all era banners in src/data/eras.json
const eras = JSON.parse(readFileSync(path.resolve(root, 'src/data/eras.json'), 'utf8'));
if (!Array.isArray(eras) || eras.length < 15) {
  errors.push(`eras.json expected >= 15 eras, found ${Array.isArray(eras) ? eras.length : 'invalid'}`);
} else {
  const seenBanners = new Map();
  for (const era of eras) {
    if (!era.bannerImage || typeof era.bannerImage !== 'string') {
      errors.push(`Era "${era.id}": missing bannerImage`);
      continue;
    }
    checkFile(era.bannerImage, `Era "${era.id}" bannerImage`, 1001);
    if (seenBanners.has(era.bannerImage)) {
      errors.push(
        `Era "${era.id}" duplicates bannerImage "${era.bannerImage}" already used by "${seenBanners.get(era.bannerImage)}"`
      );
    } else {
      seenBanners.set(era.bannerImage, era.id);
    }
  }
}

// 2. Audit all canonical faction crests in src/data/factions.json -> src/assets/factions/<id>.svg
const factions = JSON.parse(readFileSync(path.resolve(root, 'src/data/factions.json'), 'utf8'));
if (!Array.isArray(factions) || factions.length === 0) {
  errors.push('factions.json is empty or invalid');
} else {
  for (const fac of factions) {
    checkFile(`src/assets/factions/${fac.id}.svg`, `Faction "${fac.id}" crest`, 201);
  }
}

// 3. Audit every static import and ./src/assets/images/ reference in src/engine/visualAtmosphere.ts
const visualAtmoSrc = readFileSync(path.resolve(root, 'src/engine/visualAtmosphere.ts'), 'utf8');
const importMatches = visualAtmoSrc.matchAll(/from\s+['"](\.\.\/assets\/images\/[^'"]+)['"]/g);
let checkedScenes = 0;
for (const match of importMatches) {
  const rel = match[1].replace(/^\.\.\//, 'src/');
  checkFile(rel, 'visualAtmosphere static import');
  checkedScenes += 1;
}
const stringMatches = visualAtmoSrc.matchAll(/['"](\.\/src\/assets\/images\/[^'"]+)['"]/g);
for (const match of stringMatches) {
  checkFile(match[1], 'visualAtmosphere string path');
  checkedScenes += 1;
}
if (checkedScenes < 20) {
  errors.push(`visualAtmosphere.ts checked fewer than 20 scene assets (${checkedScenes})`);
}

// Include the public interiors, arcade textures and launcher icons too.
// A repeated placeholder must not satisfy several differently named entries.
const art = new Map();
for (const [directory, suffix, minimum] of [
  ['public/art', /\.webp$/, 80],
  ['src/assets/images', /\.(webp|jpg)$/, 52],
  ['public/art/ships', /\.svg$/, 46],
  ['src/assets/factions', /\.svg$/, factions.length],
  ['public', /^(apple-touch-icon|pwa-[^/]+)\.png$|^icon\.svg$/, 5],
]) {
  const paths = readdirSync(directory, { recursive: true }).filter(name => suffix.test(name));
  if (paths.length < minimum) errors.push(`${directory} contains only ${paths.length} of ${minimum} required assets`);
  for (const file of paths) {
    const location = path.join(directory, file);
    checkFile(location, 'Game artwork', file.endsWith('.svg') ? 200 : 1000);
    const key = readFileSync(location, 'base64');
    if (art.has(key)) errors.push(`${location} duplicates ${art.get(key)}`);
    art.set(key, location);
  }
}

// Model art is explicit by catalog ID, not a shared photograph by hull class.
const shipCatalog = JSON.parse(readFileSync('public/data/starships.json','utf8'));
const shipVisuals=JSON.parse(readFileSync('src/data/ship_visual_catalog.json','utf8'));
const visualById=new Map(shipVisuals.map(v=>[v.id,v]));
if (visualById.size!==shipCatalog.length) errors.push('Ship visualization coverage differs from catalog');
if(new Set(shipVisuals.map(v=>v.render)).size!==45) errors.push('Expected 45 unique cinematic renders covering 46 ship entries');
for(const ship of shipCatalog){
 const visual=visualById.get(ship.id);
 if(!visual||visual.name!==ship.name||!['reference','legends','concept'].includes(visual.status)) errors.push('Missing model-specific visual: '+ship.id);
 else {
  checkFile('public/'+visual.art.replace(/^\.\//,''),'Model '+ship.id,1000);
  checkFile('public/'+visual.render.replace(/^\.\//,''),'Cinematic ship '+ship.id,1000);
  if(visual.renderStatus!=='artistic-interpretation') errors.push('Ship render needs interpretation label: '+ship.id);
 }
}
const experience=JSON.parse(readFileSync('src/data/experience_art_catalog.json','utf8'));
const arcadeIds=Object.keys(experience.arcade);
if(arcadeIds.length!==29) errors.push('Each of the 29 arcade modes needs original art');
const activityIds=new Set(experience.activities.flatMap(a=>[a.id,...a.aliases]));
if(experience.activities.length!==34 || activityIds.size!==experience.activities.reduce((n,a)=>n+1+a.aliases.length,0)) errors.push('Activity illustration aliases must be unique');
for(const asset of [...Object.values(experience.arcade),...experience.activities.map(a=>a.art)]) checkFile('public/'+asset.replace(/^\.\//,''),'Experience scene '+asset,1000);
const loreManifest=JSON.parse(readFileSync('docs/lore-art-assets.json','utf8'));
if(loreManifest.assets.length<175)errors.push('Lore art manifest does not cover original and additional illustrations');
for(const a of loreManifest.assets){
 checkFile(a.file,'Lore art '+a.file,1000);
 if(existsSync(a.file)&&createHash('sha256').update(readFileSync(a.file)).digest('hex')!==a.sha256) errors.push('Art manifest checksum mismatch: '+a.file);
}

if (errors.length > 0) {
  console.error('VISUAL ASSET AUDIT FAILED:');
  for (const err of errors) {
    console.error('  -', err);
  }
  process.exit(1);
}

console.log(
  `Visual asset audit passed: ${eras.length} unique era banners, ${factions.length} faction crests, ${checkedScenes} scene references, ${art.size} distinct visual files verified.`
);

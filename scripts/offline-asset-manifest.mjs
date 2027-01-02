import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const shared=['planets','starships','activities','career_milestones','transitions','force_powers'];
/** Exact deterministic shipped representation. JSON is the same canonical
 * JSON.stringify output as the dist optimization plugin; images are copied
 * byte-for-byte. The entire signed scope is content-addressed, not only semver. */
export function createOfflineAssetManifest(root,env=process.env){
 const read=(p)=>readFileSync(path.resolve(root,p));
 const pkg=JSON.parse(read('package.json'));
 const eras=JSON.parse(read('src/data/eras.json'));
 if(eras.length!==15||new Set(eras.map(e=>e.id)).size!==15)throw Error('Offline manifest requires the complete 15-era registry.');
 const entries=[];
 const add=(url,label,kind,file)=>{
   const raw=read(file),bytes=kind==='json'?Buffer.from(JSON.stringify(JSON.parse(raw)),'utf8'):raw;
   entries.push({path:url,label,kind,sha256:digest(bytes),bytes:bytes.length});
 };
 for(const id of shared)add('./data/'+id+'.json',id+'.json','json','public/data/'+id+'.json');
 for(const e of eras){
   for(const [kind,label] of [['jobs','careers'],['events','events']])add('./data/'+kind+'_'+e.id+'.json',e.name+' '+label,'json','public/data/'+kind+'_'+e.id+'.json');
   if(typeof e.bannerImage!=='string'||!/^\.\/src\/assets\/images\/era_[a-z0-9_]+\.jpg$/i.test(e.bannerImage))throw Error('Invalid installed era banner '+e.id);
   add(e.bannerImage,e.name+' banner','image',e.bannerImage.slice(2));
 }
 if(entries.length!==51||new Set(entries.map(x=>x.path)).size!==entries.length)throw Error('Offline manifest must contain exactly 51 unique required assets.');
 const build={appVersion:String(env.VITE_APP_VERSION||pkg.version),buildNumber:String(env.VITE_BUILD_NUMBER||'local'),source:String(env.VITE_COMMIT_SHA||'content-addressed')};
 const id=digest(Buffer.from(JSON.stringify({schema:2,build,eraIds:eras.map(e=>e.id),entries}),'utf8'));
 return {schema:2,id,build,eraIds:eras.map(e=>e.id),entries};
}

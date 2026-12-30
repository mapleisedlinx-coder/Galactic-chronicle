// Fail closed on mixed runner artifacts. The exact same packaged web build is
// tested by every browser shard and consumed by Capacitor; the publisher
// revalidates the release version, run, commit and actual SHA-256 bytes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const E=process.env;
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const pkg=()=>read('package.json');
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const hex=v=>assert.match(v??'',/^[0-9a-f]{64}$/,'Expected SHA-256 required');
const base=()=>({sha:E.GITHUB_SHA,runId:E.GITHUB_RUN_ID,buildNumber:Number(E.GITHUB_RUN_NUMBER),version:pkg().version});
function verifyBase(p){
 assert.match(p.sha??'',/^[a-f0-9]{40}$/);
 assert.match(p.runId??'',/^\d+$/);
 assert.ok(Number.isSafeInteger(p.buildNumber)&&p.buildNumber>0);
 for(const [k,v] of Object.entries(base()))assert.equal(p[k],v,`Release input ${k} mismatch`);
}
const action=process.argv[2];
if(action==='create-input'){
 const p=base();verifyBase(p);
 assert.equal(read('package-lock.json').packages[''].version,p.version,'Dependency lock version mismatch');
 assert.equal(p.version,E.APP_VERSION);
 assert.equal(p.buildNumber,Number(E.BUILD_NUMBER));
 writeFileSync('ci-inputs/provenance.json',JSON.stringify(p,null,2)+'\n');
}else if(action==='verify-input'){
 const p=read('ci-inputs/provenance.json'); verifyBase(p);
 assert.equal(read('package-lock.json').packages[''].version,p.version,'Dependency lock version mismatch');
 assert.equal(p.version,E.APP_VERSION);
 assert.equal(p.buildNumber,Number(E.BUILD_NUMBER));
}else if(action==='create-output'||action==='verify-output'){
 const dir='dist-apk/';
 hex(E.PAYLOAD_SHA256);
 if(action==='create-output'){
  const input=read('ci-inputs/provenance.json');verifyBase(input);
  writeFileSync(dir+'release-provenance.json',JSON.stringify({...input,payloadSha256:E.PAYLOAD_SHA256},null,2)+'\n');
 }
 const p=read(dir+'release-provenance.json');verifyBase(p);
 assert.equal(p.payloadSha256,E.PAYLOAD_SHA256,'Prepared web payload mismatch');
 const manifest=read(dir+'update-manifest.json');
 assert.equal(manifest.version,E.APP_VERSION);assert.equal(manifest.version,p.version);
 assert.equal(manifest.buildNumber,Number(E.BUILD_NUMBER));assert.equal(manifest.buildNumber,p.buildNumber);
 assert.equal(manifest.minNativeVersion,Number(E.NATIVE_VERSION));
 hex(manifest.bundleChecksum);assert.equal(hash(dir+'galactic-chronicle-bundle.zip'),manifest.bundleChecksum,'OTA bundle checksum mismatch');
 const prefix=`https://github.com/${E.GITHUB_REPOSITORY}/releases/download/ota-latest/`;
 assert.equal(manifest.bundleUrl,prefix+'galactic-chronicle-bundle.zip');
 assert.equal(manifest.apkUrl,prefix+'galactic-chronicle-debug.apk');
 const notes=readFileSync(dir+'release-notes.md','utf8');
 assert.ok(notes.includes(JSON.stringify(manifest)),'Release notes do not embed verified manifest');
}else throw new Error('Usage: ci-release-provenance.mjs create-input | verify-input | create-output | verify-output');

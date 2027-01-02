import assert from 'node:assert/strict';
import {test} from 'node:test';
import notes from '../../data/release_notes.json';
import {releaseNoteJumpStatus, visibleReleaseHighlights, RELEASE_HIGHLIGHT_PREVIEW_LIMIT} from './releaseBriefing';
import {PRIMARY_TAB_ORDER} from './tabs';
import {routes} from '../wayfinder';

const currentDirectory=routes.map(([key])=>({id:'jump-'+key}));
test('every historical release note resolves through an explicit current destination or a truthful unavailable reason',()=>{
 const categories=new Set(['life','careers','upgrades','artwork','events','combat']);
 const ids=new Set<string>();
 for(const highlight of notes.highlights){
  assert.ok(categories.has(highlight.category),highlight.id);
  assert.ok(!ids.has(highlight.id),highlight.id);ids.add(highlight.id);
  const status=releaseNoteJumpStatus(highlight.jumpTarget,PRIMARY_TAB_ORDER,currentDirectory);
  if(status.destination===null)assert.ok(status.lockReason,highlight.id);
  else if(status.destination.kind==='primary')assert.ok(PRIMARY_TAB_ORDER.includes(status.destination.tab));
  else { const id=status.destination.id;assert.ok(currentDirectory.some(d=>d.id===id),highlight.id); }
 }
});
test('legacy primary aliases map to actual five tabs and unknown routes never silently navigate',()=>{
 for(const [key,tab] of Object.entries({life:'self',career:'path',path:'path',activities:'path',factions:'galaxy',galaxy:'galaxy',empire:'assets',assets:'assets',chronicle:'chronicle'})){
  const status=releaseNoteJumpStatus(key,PRIMARY_TAB_ORDER,currentDirectory);
  assert.equal(status.destination?.kind,'primary');
  if(status.destination?.kind==='primary')assert.equal(status.destination.tab,tab);
  assert.equal(status.lockReason,null);
 }
 for(const key of ['starhaven','signal','redline','last-light','not-a-route','__proto__','constructor']){
  if(currentDirectory.some(d=>d.id==='jump-'+key))continue;
  assert.equal(releaseNoteJumpStatus(key,PRIMARY_TAB_ORDER,currentDirectory).destination,null);
 }
});
test('release notes respect live visible tabs and actual directory locks instead of claiming a destination is ready',()=>{
 const detention=releaseNoteJumpStatus('assets',['self','chronicle'],currentDirectory,true);
 assert.match(detention.lockReason??'',/detained/);
 assert.match(releaseNoteJumpStatus('galaxy',['self','path','chronicle'],currentDirectory).lockReason??'',/life stage/);
 const settings=releaseNoteJumpStatus('settings',PRIMARY_TAB_ORDER,currentDirectory);
 assert.deepEqual(settings,{destination:{kind:'directory',id:'jump-settings'},lockReason:null});
 const blocked=releaseNoteJumpStatus('frontlines',PRIMARY_TAB_ORDER,[{id:'jump-frontlines',locked:'Requires an adult appointment.'}]);
 assert.equal(blocked.lockReason,'Requires an adult appointment.');
});

test('recent updates render in a bounded preview without deleting or reordering archival highlights',()=>{
 const preview=visibleReleaseHighlights(notes.highlights,false);
 assert.equal(preview.length,RELEASE_HIGHLIGHT_PREVIEW_LIMIT);
 assert.deepEqual(preview,notes.highlights.slice(0,RELEASE_HIGHLIGHT_PREVIEW_LIMIT));
 assert.equal(visibleReleaseHighlights(notes.highlights,true),notes.highlights);
 assert.equal(visibleReleaseHighlights(notes.highlights.slice(0,3),false).length,3);
});

import type { PrimaryTabId } from './tabs';

/** Historical release notes are kept as authored. Resolve legacy tab aliases
 * explicitly; never pass an unknown raw string into live navigation. */
const primaryRoutes={
  life:{tab:'self',subTab:'overview'},
  career:{tab:'path',subTab:'duty'},
  path:{tab:'path',subTab:'duty'},
  activities:{tab:'path'},
  factions:{tab:'galaxy'},
  galaxy:{tab:'galaxy'},
  assets:{tab:'assets'},
  empire:{tab:'assets'},
  chronicle:{tab:'chronicle',subTab:'feed'},
} as const satisfies Record<string,{tab:PrimaryTabId;subTab?:string}>;

export type ReleaseNoteDestination =
  | {kind:'primary';tab:PrimaryTabId;subTab?:string}
  | {kind:'directory';id:string};
export type ReleaseJumpTarget=string;
export type ReleaseNoteJumpStatus={destination:ReleaseNoteDestination|null;lockReason:string|null};

export function releaseNoteJumpStatus(
  target:ReleaseJumpTarget,
  visibleTabs:readonly PrimaryTabId[],
  directory:readonly {id:string;locked?:string|null}[],
  detained=false,
):ReleaseNoteJumpStatus{
  if(Object.hasOwn(primaryRoutes,target)){
    const route=primaryRoutes[target as keyof typeof primaryRoutes];
    return {destination:{kind:'primary',...route},lockReason:visibleTabs.includes(route.tab)?null:
      detained?'This destination is not available while detained.':'This destination is not available at your current life stage.'};
  }
  const entry=directory.find(x=>x.id===`jump-${target}`);
  if(entry)return {destination:{kind:'directory',id:entry.id},lockReason:entry.locked||null};
  return {destination:null,lockReason:'This earlier update has no direct destination in the current menu.'};
}

/** Keep the current/recent release readable on a small device. The complete
 * authored archive remains available in one explicit step. */
export const RELEASE_HIGHLIGHT_PREVIEW_LIMIT=24;
export function visibleReleaseHighlights<T>(items:readonly T[],showOlder:boolean):readonly T[]{
  return showOlder?items:items.slice(0,RELEASE_HIGHLIGHT_PREVIEW_LIMIT);
}

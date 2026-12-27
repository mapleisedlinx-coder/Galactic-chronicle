import type { PrimaryTabId } from '../engine/navigation';

const paths: Record<PrimaryTabId,string> = {
  self:'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z M4 5 6 3 M18 21 20 19',
  path:'M2 4 12 9 22 4V9L12 14 2 9Z M2 14 12 19 22 14 M12 2V5',
  galaxy:'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M5 10Q-5 21 12 14T19 8 M19 2V4',
  assets:'M3 7 12 2 21 7V17L12 22 3 17Z M3 7 12 12 21 7 M12 12V22 M7 5 16 10V14',
  chronicle:'M5 3H19V21H5Z M9 7H15 M9 11H15 M9 15H12 M2 6V18 M22 6V18',
};
export function SectionGlyph({id}: {id: PrimaryTabId}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d={paths[id]}/>
  </svg>;
}

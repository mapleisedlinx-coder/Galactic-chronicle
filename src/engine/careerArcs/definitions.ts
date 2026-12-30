import { careerArcContentA } from './content-a';
import { careerArcContentB } from './content-b';
import { careerArcContentC } from './content-c';
import type { CareerArcDef } from './model';

export const careerArcDefinitions: readonly CareerArcDef[] = [...careerArcContentA,...careerArcContentB,...careerArcContentC];
export const careerArcDefinitionsById: ReadonlyMap<string,CareerArcDef> = new Map(careerArcDefinitions.map(d=>[d.id,d]));

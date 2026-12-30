import type { CharacterState as Life, GameCatalog } from '../types';
import type { Story } from '../lifeStories';
import { aspirationStories } from './aspiration';
import { careerSagaStories } from './career';
import { inheritedSagaStories } from './inherit';
import { careerNetworkStories } from '../careerNetwork';
import { personalSagaStories } from './threads';
export function sagaStories(s:Life,c:GameCatalog):Story[]{
  return [...aspirationStories(s),...inheritedSagaStories(s),...careerSagaStories(s,c),...personalSagaStories(s,c),...careerNetworkStories(s,c)]
    .filter(t=>t.choices.some(o=>!o.lock));
}
export { book, readStorySaga } from './state';
export { careerJourneys, sourceNames } from './catalog';
export { chooseSagaBequest, inheritStorySaga, useInheritedCareerReference } from './inherit';
export { careerCredentialMultiplier } from './career';
export { syncServicePeople } from './service';

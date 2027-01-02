import type {CharacterState as Life,RelationshipRecord as Person} from './types';

/** Contact IDs can survive succession; a new player never inherits someone
 * else's inbox. Pure owner-scoped history for low-level identity consumers. */
export function historyFor(s:Life,r:Person):NonNullable<Person['sharedLife']>{
 return r.sharedLife&&r.sharedLife.owner===s.id?r.sharedLife:{owner:s.id,moments:[],mail:{}};
}

import {createContext} from 'react';
import type {NavigationSnapshot} from '../engine/navigation';
/** One immutable navigation projection from App, shared by the life dashboard. */
export const NavigationSnapshotContext=createContext<NavigationSnapshot|null|undefined>(undefined);

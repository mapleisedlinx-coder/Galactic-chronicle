import { lazy } from 'react';

export const AtmosphereBackdrop = lazy(() =>
  import('../components/AtmosphereBackdrop').then((m) => ({ default: m.AtmosphereBackdrop }))
);
export const CharacterAvatar = lazy(() =>
  import('../components/CharacterAvatar').then((m) => ({ default: m.CharacterAvatar }))
);
export const ChroniclePanel = lazy(() =>
  import('../components/ChroniclePanel').then((m) => ({ default: m.ChroniclePanel }))
);
export const PathHubPanel = lazy(() =>
  import('../components/PathHubPanel').then((m) => ({ default: m.PathHubPanel }))
);
export const VitalsSidebar = lazy(() =>
  import('../components/VitalsSidebar').then((m) => ({ default: m.VitalsSidebar }))
);
export const TacticalVitalsRibbon = lazy(() =>
  import('../components/TacticalVitalsRibbon').then((m) => ({ default: m.TacticalVitalsRibbon }))
);
export const TitleScreen = lazy(() =>
  import('../components/TitleScreen').then((m) => ({ default: m.TitleScreen }))
);
export const FactionsPanel = lazy(() =>
  import('../components/FactionsPanel').then((m) => ({ default: m.FactionsPanel }))
);
export const LifePanel = lazy(() =>
  import('../components/LifePanel').then((m) => ({ default: m.LifePanel }))
);

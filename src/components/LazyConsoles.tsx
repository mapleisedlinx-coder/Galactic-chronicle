import React, { Suspense, lazy } from 'react';
import type { Boardroom as BoardroomType } from './Boardroom';
import type { Farshore as FarshoreType } from './Farshore';
import type { Letters as LettersType } from './Letters';
import type { TradeWinds as TradeWindsType } from './TradeWinds';
import type { Afterlight as AfterlightType } from './Afterlight';
import type { LivingGalaxy as LivingGalaxyType } from './LivingGalaxy';

const LazyBoardroomInner = lazy(() =>
  import('./Boardroom').then((m) => ({ default: m.Boardroom }))
);
const LazyFarshoreInner = lazy(() =>
  import('./Farshore').then((m) => ({ default: m.Farshore }))
);
const LazyLettersInner = lazy(() =>
  import('./Letters').then((m) => ({ default: m.Letters }))
);
const LazyTradeWindsInner = lazy(() =>
  import('./TradeWinds').then((m) => ({ default: m.TradeWinds }))
);
const LazyAfterlightInner = lazy(() =>
  import('./Afterlight').then((m) => ({ default: m.Afterlight }))
);
const LazyLivingGalaxyInner = lazy(() =>
  import('./LivingGalaxy').then((m) => ({ default: m.LivingGalaxy }))
);

export const Boardroom: React.FC<React.ComponentProps<typeof BoardroomType>> = (props) => (
  <Suspense fallback={null}>
    <LazyBoardroomInner {...props} />
  </Suspense>
);

export const Farshore: React.FC<React.ComponentProps<typeof FarshoreType>> = (props) => (
  <Suspense fallback={null}>
    <LazyFarshoreInner {...props} />
  </Suspense>
);

export const Letters: React.FC<React.ComponentProps<typeof LettersType>> = (props) => (
  <Suspense fallback={null}>
    <LazyLettersInner {...props} />
  </Suspense>
);

export const TradeWinds: React.FC<React.ComponentProps<typeof TradeWindsType>> = (props) => (
  <Suspense fallback={null}>
    <LazyTradeWindsInner {...props} />
  </Suspense>
);

export const Afterlight: React.FC<React.ComponentProps<typeof AfterlightType>> = (props) => (
  <Suspense fallback={null}>
    <LazyAfterlightInner {...props} />
  </Suspense>
);

export const LivingGalaxy: React.FC<React.ComponentProps<typeof LivingGalaxyType>> = (props) => (
  <Suspense fallback={null}>
    <LazyLivingGalaxyInner {...props} />
  </Suspense>
);

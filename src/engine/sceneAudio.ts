import type { Cue } from './immersion';
import type { PlanetAmbienceBiome, StarWarsTrackId } from './audio/tracks';

// Theme IDs reference the player's existing soundtrack library. No media requests here.
export function themeFor(c:Cue):StarWarsTrackId|undefined {
  switch (c.stage) {
    case 'Home': return c.light === 'Night' ? 'across_the_stars' : 'force_theme';
    case 'Ship': return 'main_title';
    case 'Ceremony': case 'Victory': return 'throne_room';
    case 'Travel': return 'march_of_the_resistance';
    case 'Return': return 'rogue_one_hope';
    case 'Orbit': return 'battle_of_the_heroes';
    case 'Ground': return 'duel_of_the_fates';
    case 'Surface':
      if (c.sky === 'squall') return 'rogue_one_hope';
      if (c.light === 'Night') return 'across_the_stars';
  }
}
export function ambienceFor(c:Cue):PlanetAmbienceBiome {
  switch (c.sky) {
    case 'squall': case 'rain': case 'mist': return 'ocean_rain';
    case 'dust': case 'snow': case 'frost': return 'desert_wind';
    case 'ash': return 'volcanic_forge';
    case 'traffic': case 'stars': return 'ecumenopolis';
    default: return 'force_forest';
  }
}

// The same noise and oscillator graph is tuned to the space around the listener.
// Center, filter sweep, swell rate, drone, relative level.
export function soundscape(c:Cue): [number,number,number,number,number] {
  const wet = c.sky==='rain' || c.sky==='squall';
  switch (c.stage) {
    case 'Home': return [wet?490:240,85,0.13,82,0.52];
    case 'Ship': return [230,40,0.45,73,0.85];
    case 'Ceremony': case 'Victory': return [540,95,0.24,293.66,0.74];
    case 'Travel': return [460,210,0.65,110,1.08];
    case 'Orbit': return [270,105,1.32,55,1.02];
    case 'Ground': return [wet?800:340,160,1.04,65.41,1.14];
    case 'Return': return [250,62,0.12,98,0.58];
  }
  switch(c.sky) {
    case 'squall': return [1280,470,0.21,92.5,1.35];
    case 'rain': return [980,180,0.16,110,1.12];
    case 'snow': case 'frost': return [650,225,0.09,196,0.72];
    case 'ash': return [190,60,0.24,65.4,1.1];
    case 'dust': return [455,185,0.19,146.8,1];
    case 'traffic': return [415,245,0.31,98,1];
    case 'stars': return [205,32,0.18,82,0.65];
    case 'mist': return [350,82,0.08,130,0.7];
    default: return [580,148,0.22,392,c.light==='Night'?0.53:0.82];
  }
}

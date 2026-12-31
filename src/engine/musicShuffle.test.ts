import assert from 'node:assert/strict';
import test from 'node:test';
import { ShuffleBag } from './audio/shuffle';
import {
  addLocalMusicFiles,
  getActiveLocalMusicTrack,
  getActivePlayingTrack,
  getLocalMusicTracks,
  getMusicPlaybackMode,
  getSelectedMusicTrack,
  isMusicShuffleEnabled,
  removeLocalMusicTrack,
  setMusicContext,
  setMusicEnabled,
  setMusicPlaybackMode,
  setMusicShuffleEnabled,
  setSelectedMusicTrack,
  stepNextMusicTrack,
  STAR_WARS_TRACKS,
} from './music';

test('shuffle uses every track before repeating, including across cycle boundaries', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  for (let seed = 1; seed <= 50; seed++) {
    let n = seed;
    const bag = new ShuffleBag<string>(() => ((n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 2 ** 32));
    let current = 'a';
    let seen = [current];
    for (let i = 0; i < 4; i++) {
      const next = bag.next(ids, current)!;
      assert.notEqual(next, current);
      seen.push(next);
      current = next;
    }
    assert.deepEqual(seen.sort(), ids);
    for (let cycle = 0; cycle < 4; cycle++) {
      seen = [];
      for (let i = 0; i < ids.length; i++) {
        const next = bag.next(ids, current)!;
        assert.notEqual(next, current);
        seen.push(next);
        current = next;
      }
      assert.deepEqual(seen.sort(), ids);
    }
  }
});

test('shuffle manual pick and changing the pool never causes an immediate repeat', () => {
  const bag = new ShuffleBag<string>(() => 0.5);
  assert.equal(bag.next(['a'], 'a'), 'a');
  assert.equal(bag.next([], 'a'), undefined);
  const chosen = bag.next(['a', 'b', 'c'], 'a')!;
  const manual = ['b', 'c'].find(id => id !== chosen)!;
  assert.notEqual(bag.next(['a', 'b', 'c'], manual), manual);
  assert.notEqual(bag.next(['c', 'd'], 'c'), 'c');
});

test('player shuffle pins adaptive track, preserves preference, and returns to adaptive explicitly', () => {
  setMusicEnabled(false);
  setMusicPlaybackMode('holo_synth');
  setSelectedMusicTrack('auto');
  setMusicContext({ phase:'title' });
  const first = getActivePlayingTrack().id;
  setMusicShuffleEnabled(true);
  assert.equal(isMusicShuffleEnabled(), true);
  assert.equal(getSelectedMusicTrack(), first);
  setMusicContext({ phase:'playing', factionId:'jedi_order' });
  assert.equal(getActivePlayingTrack().id, first);
  const visited = new Set([first]);
  for (let i=1;i<STAR_WARS_TRACKS.length;i++) {
    const next = stepNextMusicTrack();
    assert.notEqual(next, 'auto');
    assert.equal(visited.has(getActivePlayingTrack().id), false);
    visited.add(getActivePlayingTrack().id);
  }
  assert.equal(visited.size, STAR_WARS_TRACKS.length);
  setSelectedMusicTrack('auto');
  assert.equal(isMusicShuffleEnabled(), false);
  assert.equal(getActivePlayingTrack().id, 'force_theme');
  setMusicContext({ phase:'title' });
});

test('imported local files form their own playlist and do not occupy built-in theme slots', async () => {
  setMusicEnabled(false);
  const files = ['Quiet A.wav', 'Quiet B.wav', 'Quiet C.wav'].map(name => new File([new Uint8Array([0])], name, { type:'audio/wav', lastModified:1 }));
  assert.equal(addLocalMusicFiles(files),3);
  assert.equal(addLocalMusicFiles(files),0);
  assert.equal(addLocalMusicFiles([new File(['x'],'not-audio.txt')]),0);
  assert.equal(getMusicPlaybackMode(),'local_files');
  const first = getActiveLocalMusicTrack()!;
  setMusicShuffleEnabled(true);
  const seen = new Set([first.id]);
  for (let i=0;i<2;i++) {
    stepNextMusicTrack();
    const selected = getActiveLocalMusicTrack()!;
    assert.equal(seen.has(selected.id),false);
    seen.add(selected.id);
  }
  assert.equal(seen.size,3);
  const current = getActiveLocalMusicTrack()!;
  stepNextMusicTrack();
  assert.notEqual(getActiveLocalMusicTrack()?.id,current.id);
  for (const track of getLocalMusicTracks()) removeLocalMusicTrack(track.id);
  assert.equal(getLocalMusicTracks().length,0);
  assert.equal(getActiveLocalMusicTrack(),null);
  assert.equal(getMusicPlaybackMode(),'holo_synth');
  setMusicShuffleEnabled(false);
});

test('all 24 Star Wars soundtrack entries have unique IDs, valid MIDI arrangements, and selectable playback', () => {
  assert.equal(STAR_WARS_TRACKS.length, 24);
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  for (const track of STAR_WARS_TRACKS) {
    assert.equal(seenIds.has(track.id), false, `duplicate track id ${track.id}`);
    assert.equal(seenTitles.has(track.title), false, `duplicate track title ${track.title}`);
    seenIds.add(track.id);
    seenTitles.add(track.title);
    assert.ok(track.bpm >= 50 && track.bpm <= 180, `${track.id} bpm in musical range`);
    assert.ok(track.audioUrls.length >= 2, `${track.id} has primary and backup streams`);
    for (const url of track.audioUrls) {
      assert.match(url, /^https:\/\/archive\.org\/download\/.+\.mp3$/);
    }
    for (const note of [...track.leadNotes, ...track.harmonyNotes]) {
      assert.ok(Number.isFinite(note.beats) && note.beats > 0, `${track.id} note beats > 0`);
      if (note.midi !== null) {
        assert.ok(Number.isInteger(note.midi) && note.midi >= 24 && note.midi <= 108, `${track.id} MIDI pitch in range`);
      }
    }
  }
  setMusicEnabled(false);
  setSelectedMusicTrack('reys_theme');
  assert.equal(getActivePlayingTrack().id, 'reys_theme');
  setSelectedMusicTrack('princess_leias_theme');
  assert.equal(getActivePlayingTrack().id, 'princess_leias_theme');
  setSelectedMusicTrack('auto');
});


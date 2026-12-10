import type { Track } from '../types/music';
import siddhiLogoImg from '../assets/images/siddhi_logo_1796814865609.jpg';
import albumMidnightOceanImg from '../assets/images/album_midnight_ocean_1796814864726.jpg';
import albumNeonHorizonImg from '../assets/images/album_neon_horizon_1796814866003.jpg';
import albumCosmicPulseImg from '../assets/images/album_cosmic_pulse_1796814864880.jpg';
import albumVelvetRainImg from '../assets/images/album_velvet_rain_1796814866333.jpg';

export const SIDDHI_LOGO_URL = siddhiLogoImg;

export const BUILTIN_TRACKS: Track[] = [
  {
    id: 'builtin-midnight-ocean',
    title: 'Midnight Ocean',
    artist: 'Aarav Mehta',
    album: 'Deep Currents',
    duration: 28,
    artworkUrl: albumMidnightOceanImg,
    source: 'builtin',
    format: 'WAV',
    addedAt: 1700000001000,
    synthPreset: 0,
  },
  {
    id: 'builtin-electric-horizon',
    title: 'Electric Horizon',
    artist: 'Siddhi Collective',
    album: 'Obsidian Sky',
    duration: 28,
    artworkUrl: albumNeonHorizonImg,
    source: 'builtin',
    format: 'WAV',
    addedAt: 1700000002000,
    synthPreset: 1,
  },
  {
    id: 'builtin-cosmic-pulse',
    title: 'Cosmic Pulse',
    artist: 'Tara Sen',
    album: 'Resonance',
    duration: 28,
    artworkUrl: albumCosmicPulseImg,
    source: 'builtin',
    format: 'WAV',
    addedAt: 1700000003000,
    synthPreset: 2,
  },
  {
    id: 'builtin-velvet-rain',
    title: 'Velvet Rain',
    artist: 'Kabir Rao',
    album: 'Monsoon Nocturne',
    duration: 28,
    artworkUrl: albumVelvetRainImg,
    source: 'builtin',
    format: 'WAV',
    addedAt: 1700000004000,
    synthPreset: 3,
  },
];

const wavCache = new Map<number, string>();

const CHORD_PROGRESSIONS: number[][][] = [
  // Preset 0: Midnight Ocean (D minor 9 -> Bb maj7 -> G minor 7 -> A sus4)
  [
    [146.83, 220.0, 261.63, 329.63],
    [116.54, 174.61, 220.0, 293.66],
    [98.0, 146.83, 174.61, 233.08],
    [110.0, 164.81, 220.0, 293.66],
  ],
  // Preset 1: Electric Horizon (C minor 7 -> Ab maj7 -> Eb maj7 -> Bb 6)
  [
    [130.81, 196.0, 233.08, 311.13],
    [103.83, 155.56, 196.0, 261.63],
    [155.56, 233.08, 293.66, 392.0],
    [116.54, 174.61, 233.08, 293.66],
  ],
  // Preset 2: Cosmic Pulse (F# minor 7 -> D maj7 -> A maj7 -> E 6)
  [
    [185.0, 277.18, 329.63, 440.0],
    [146.83, 220.0, 277.18, 369.99],
    [110.0, 164.81, 207.65, 277.18],
    [164.81, 246.94, 329.63, 415.3],
  ],
  // Preset 3: Velvet Rain (E minor 9 -> C maj7 -> A minor 7 -> B minor 7)
  [
    [164.81, 246.94, 293.66, 369.99],
    [130.81, 196.0, 246.94, 329.63],
    [110.0, 164.81, 196.0, 261.63],
    [123.47, 185.0, 220.0, 293.66],
  ],
];

/**
 * Generates a rich polyphonic stereo WAV Blob URL offline for built-in tracks
 * so equalizer, visualizer, seeking, and MediaSession work identically to real MP3/WAV files.
 */
export function getSynthTrackBlobUrl(presetIndex: number = 0): string {
  const idx = Math.abs(presetIndex) % CHORD_PROGRESSIONS.length;
  const cached = wavCache.get(idx);
  if (cached) return cached;

  const sampleRate = 22050;
  const durationSec = 28;
  const totalSamples = sampleRate * durationSec;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataSize = totalSamples * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const chords = CHORD_PROGRESSIONS[idx];
  const barDuration = 3.5; // 8 bars * 3.5s = 28s
  const twoPi = Math.PI * 2;

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const barIndex = Math.floor(t / barDuration) % chords.length;
    const barTime = t % barDuration;
    const chord = chords[barIndex];

    // Pad envelope per bar
    const attack = Math.min(1, barTime / 0.45);
    const release = Math.min(1, (barDuration - barTime) / 0.5);
    const padEnv = attack * release;

    // Warm analog-style pad (fundamental + gentle 2nd harmonic)
    let padL = 0;
    let padR = 0;
    for (let c = 0; c < chord.length; c++) {
      const freq = chord[c];
      const detune = c % 2 === 0 ? 1.002 : 0.998;
      const tone =
        Math.sin(twoPi * freq * t) * 0.72 +
        Math.sin(twoPi * freq * 2 * t) * 0.16;
      const stereoTone = Math.sin(twoPi * freq * detune * t) * 0.72;
      padL += tone * (c % 2 === 0 ? 0.65 : 0.35);
      padR += stereoTone * (c % 2 === 0 ? 0.35 : 0.65);
    }
    padL = (padL / chord.length) * padEnv * 0.42;
    padR = (padR / chord.length) * padEnv * 0.42;

    // Deep sub-bass pulse on beat
    const beatTime = t % 0.875;
    const bassEnv = Math.exp(-beatTime * 3.2);
    const bassFreq = chord[0] * 0.5;
    const bass =
      (Math.sin(twoPi * bassFreq * t) +
        0.22 * Math.sin(twoPi * bassFreq * 2 * t)) *
      bassEnv *
      0.32;

    // Gentle crystal arpeggio pluck every eighth note
    const stepDur = 0.4375;
    const stepIndex = Math.floor(t / stepDur);
    const stepTime = t % stepDur;
    const arpFreq = chord[(stepIndex + idx) % chord.length] * 2;
    const arpEnv = Math.exp(-stepTime * 7.5);
    const arp =
      (Math.sin(twoPi * arpFreq * t) * 0.8 +
        Math.sin(twoPi * arpFreq * 1.5 * t) * 0.15) *
      arpEnv *
      0.16;

    const pan = Math.sin(t * 0.7) * 0.35;
    const arpL = arp * (0.5 - pan * 0.5);
    const arpR = arp * (0.5 + pan * 0.5);

    // Master fade-in / fade-out at track boundaries
    const masterFade =
      Math.min(1, t / 0.6) * Math.min(1, (durationSec - t) / 0.8);

    const sampleL = Math.max(-0.95, Math.min(0.95, (padL + bass + arpL) * masterFade));
    const sampleR = Math.max(-0.95, Math.min(0.95, (padR + bass + arpR) * masterFade));

    view.setInt16(offset, Math.round(sampleL * 32767), true);
    view.setInt16(offset + 2, Math.round(sampleR * 32767), true);
    offset += 4;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  wavCache.set(idx, url);
  return url;
}

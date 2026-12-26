// Bốn bản nhạc toybox: vòng hợp âm 8 ô nhịp, mỗi ô 8 phách đơn. Giai điệu là bậc ngũ cung (null = nghỉ).
export type TrackId = 'title' | 'morning' | 'lantern' | 'seaside';

export interface Track {
  bpm: number;
  /** nốt chủ (số MIDI) */
  root: number;
  /** hợp âm mỗi ô, tính bằng nửa cung từ nốt chủ */
  chords: number[][];
  melody: (number | null)[][];
  lead: 'marimba' | 'bell' | 'kalimba';
  comp: 'uke' | 'pizz';
  /** phách đơn gõ mõ gỗ */
  wood: number[];
}

const _ = null;
const I = [0, 4, 7];
const ii = [2, 5, 9];
const iii = [4, 7, 11];
const IV = [5, 9, 12];
const V = [7, 11, 14];
const vi = [9, 12, 16];

export const TRACKS: Record<TrackId, Track> = {
  title: {
    bpm: 116,
    root: 60,
    chords: [I, V, vi, IV, I, iii, IV, V],
    melody: [
      [2, _, 3, 4, 5, _, 3, _], [4, _, 3, _, 1, _, _, 1], [2, _, 4, 5, 7, _, 5, 4], [3, _, 5, _, 4, _, _, _],
      [2, _, 3, 4, 5, _, 7, _], [6, 5, _, 4, 2, _, _, 4], [5, _, 4, 3, 2, _, 3, _], [4, _, 1, _, 3, _, _, _],
    ],
    lead: 'marimba',
    comp: 'uke',
    wood: [2, 6],
  },
  morning: {
    bpm: 114,
    root: 65,
    chords: [I, vi, IV, V, I, IV, ii, V],
    melody: [
      [0, _, 2, _, 3, 2, _, _], [4, _, _, 3, 2, _, 0, _], [3, _, 5, _, 4, 3, _, _], [1, _, 3, _, 4, _, _, _],
      [5, _, 4, 3, 2, _, 3, _], [5, _, 3, _, _, 2, 3, _], [1, 2, 3, _, 5, _, 3, _], [4, _, 1, _, 2, _, _, _],
    ],
    lead: 'marimba',
    comp: 'uke',
    wood: [3, 7],
  },
  lantern: {
    bpm: 106,
    root: 62,
    chords: [I, iii, vi, IV, ii, V, I, V],
    melody: [
      [5, _, _, 4, _, 3, _, _], [4, _, 2, _, _, _, 4, 5], [7, _, 5, _, 4, _, _, _], [3, _, 5, 4, 3, _, 1, _],
      [1, _, 3, _, 5, _, _, 3], [4, _, _, 6, 4, _, 3, _], [2, _, 4, _, 5, _, 7, _], [4, 3, _, 1, 3, _, _, _],
    ],
    lead: 'bell',
    comp: 'pizz',
    wood: [2, 5, 6],
  },
  seaside: {
    bpm: 120,
    root: 67,
    chords: [I, IV, I, V, vi, IV, ii, V],
    melody: [
      [2, 4, _, 5, _, 4, 2, _], [3, _, 5, _, 6, 5, _, _], [2, 4, _, 5, _, 7, 5, _], [4, _, 3, _, 1, _, _, _],
      [5, _, 7, 5, 4, _, 2, _], [3, 5, _, 3, 2, _, 0, _], [1, _, 3, 1, 3, _, 5, _], [4, _, _, 3, 1, _, _, _],
    ],
    lead: 'kalimba',
    comp: 'uke',
    wood: [1, 4, 6],
  },
};

// 원투 3D — 공통 설정·상수
export const DEF = {
  rounds: 3, roundSec: 45, restSec: 15, diff: 'normal', sens: 3, voice: true, volume: 0.85,
  stance: 'orthodox', model: 'lite', handCheck: true, skeleton: false, quality: 'auto', pip: true
};
export const S = { ...DEF };
try { Object.assign(S, JSON.parse(localStorage.getItem('onetwo3d.settings.v1') || '{}')); } catch (e) {}
export const saveS = () => { try { localStorage.setItem('onetwo3d.settings.v1', JSON.stringify(S)); } catch (e) {} };

// 난이도: ttl=빈틈 유지 시간, gap=다음 공격까지 간격, atkP=상대 공격 확률, tele=공격 예고 시간
export const DIFF = {
  easy:   { ttl: 2.4, gap: 0.75, atkP: 0.12, tele: 1.25, dmg: 1.25, combos: [[1], [2], [1], [2], [1, 2], [1, 2], [3], [4], [2, 3]] },
  normal: { ttl: 1.8, gap: 0.45, atkP: 0.18, tele: 1.0, dmg: 1.0, combos: [[1], [2], [1, 2], [1, 2], [1, 1, 2], [1, 2, 3], [3, 2], [2, 3], [1, 2, 1], [5, 2], [1, 4], [1, 2, 3, 2]] },
  hard:   { ttl: 1.35, gap: 0.3, atkP: 0.24, tele: 0.82, dmg: 0.85, combos: [[1, 2], [1, 1, 2], [1, 2, 3], [1, 2, 3, 2], [1, 6, 3, 2], [5, 2], [1, 2, 5, 2], [3, 4], [1, 2, 3, 4], [2, 3, 2], [1, 2, 1, 2], [6, 5, 2]] }
};
export const SENS_TH = [0, 1.6, 2.2, 2.8, 3.4, 4.0]; // 펀치 판정 속도 문턱 (어깨너비/초)
export const KIND = { 1: 'jab', 2: 'cross', 3: 'hook', 4: 'hook', 5: 'upper', 6: 'upper', 9: 'finish' };
export const KNAME = { 1: '잽', 2: '스트레이트', 3: '훅', 4: '훅', 5: '어퍼', 6: '어퍼', 9: '피니시' };
export const KCALL = { 1: '원', 2: '투', 3: '쓰리', 4: '포', 5: '파이브', 6: '식스' };
// 몸 기준 타격 위치 (단위: 어깨너비, 코 기준; x는 그 손 쪽 바깥, y는 아래가 +)
export const ANCHOR = { jab: { x: 0.62, y: -0.12 }, cross: { x: 0.62, y: -0.12 }, hook: { x: 1.28, y: 0.02 }, upper: { x: 0.30, y: -0.86 }, finish: { x: 0, y: -0.2 } };
export const REACH = { half: 1.85, up: 1.38, down: 1.05 };
export const COL = { L: '#ff3b4e', R: '#2f7bff', Ld: '#8f1420', Rd: '#11318f', gold: '#ffc83d', ink: '#f6f3ee', mint: '#7dffb2' };
export const MP_VER = '0.10.35';
export const MODEL_URL = {
  lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'
};
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];
export const easeOut = t => 1 - (1 - t) ** 3;
export const easeIn = t => t * t * t;
export const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));

// 원투 3D — 공통 설정·상수
export const DEF = {
  rounds: 3, roundSec: 45, restSec: 15, diff: 'normal', sens: 2, voice: true, volume: 0.85,
  stage: 2, lvHit: 2, lvAtk: 2, riseOn: true, practice: false, weight: 55,
  stance: 'orthodox', model: 'full', shutter: false, tutDone: false, lvTime: 2, mode: 'stage', advOpen: false, handCheck: true, skeleton: false, quality: 'auto', pip: true
};
export const S = { ...DEF };
let _sv = {}; try { _sv = JSON.parse(localStorage.getItem('onetwo3d.settings.v1') || '{}'); Object.assign(S, _sv); } catch (e) {}
export const FIRST_STAGE_SETUP = !('stage' in _sv);
// 인식 개선판: 예전 기본값(lite)을 쓰던 사람은 한 번 full로 올려 준다
if (!_sv.mv2) { S.model = 'full'; S.mv2 = 1; } // 예전 설정에서 넘어온 경우 단계 2로 맞춘다
export const saveS = () => { try { localStorage.setItem('onetwo3d.settings.v1', JSON.stringify(S)); } catch (e) {} };

// 난이도: ttl=빈틈 유지 시간, gap=다음 공격까지 간격, atkP=상대 공격 확률, tele=공격 예고 시간
export const DIFF = {
  easy:   { ttl: 2.4, gap: 0.75, atkP: 0.12, tele: 1.25, dmg: 1.25, combos: [[1], [2], [1], [2], [1, 2], [1, 2], [3], [4], [2, 3]] },
  normal: { ttl: 1.8, gap: 0.45, atkP: 0.18, tele: 1.0, dmg: 1.0, combos: [[1], [2], [1, 2], [1, 2], [1, 1, 2], [1, 2, 3], [3, 2], [2, 3], [1, 2, 1], [5, 2], [1, 4], [1, 2, 3, 2]] },
  hard:   { ttl: 1.35, gap: 0.3, atkP: 0.24, tele: 0.82, dmg: 0.85, combos: [[1, 2], [1, 1, 2], [1, 2, 3], [1, 2, 3, 2], [1, 6, 3, 2], [5, 2], [1, 2, 5, 2], [3, 4], [1, 2, 3, 4], [2, 3, 2], [1, 2, 1, 2], [6, 5, 2]] }
};
export const SENS_TH = [0, 1.6, 2.2, 2.8, 3.4, 4.0]; // 펀치 판정 속도 문턱 (어깨너비/초) — S.sens = '얼마나 빨라야 유효타' 단계

// 미리 만든 단계: 고르면 조절바 3개(lvHit·lvAtk·sens)가 이 값으로 맞춰진다
export const STAGES = [null,
  { n: 1, tag: '입문', name: '연습봇', glove: 0x3dd68c, trunks: 0x1f7a4a, stripe: 0xffffff, hud: '#7dffb2' },
  { n: 2, tag: '초급', name: '스파링봇', glove: 0x1d5cff, trunks: 0x1b3fa8, stripe: 0xffc83d, hud: '#8fb0ff' },
  { n: 3, tag: '중급', name: '아이언 잽', glove: 0xff8a1d, trunks: 0x7a3a00, stripe: 0x111111, hud: '#ffb070' },
  { n: 4, tag: '상급', name: '카운터 킹', glove: 0x9b3dff, trunks: 0x3d1a7a, stripe: 0x7dffb2, hud: '#c79bff' },
  { n: 5, tag: '챔피언', name: '챔피언', glove: 0xffd23d, trunks: 0x141414, stripe: 0xffd23d, hud: '#ffd23d' }
];
export const CUSTOM = { n: 0, tag: '자유 모드', name: '커스텀 봇', glove: 0xe0e4ee, trunks: 0x444b5c, stripe: 0xff3b4e, hud: '#dfe6f5' };
// 지금 경기에 실제로 쓰는 규칙: 단계 모드는 고정값, 자유 모드는 사용자가 고른 값
export const STAGE_RULE = { rounds: 3, roundSec: 45, restSec: 15, riseOn: true, handCheck: true, practice: false };
export const R = () => S.mode === 'stage' ? { ...STAGE_RULE, lvHit: S.stage, lvAtk: S.stage, lvTime: S.stage } : { rounds: S.rounds, roundSec: S.roundSec, restSec: S.restSec, riseOn: S.riseOn, handCheck: S.handCheck, practice: S.practice, lvHit: S.lvHit, lvAtk: S.lvAtk, lvTime: S.lvTime };
export const stageOf = () => R().practice ? { n: -1, tag: '연습', name: '미트 봇', glove: 0xffc83d, trunks: 0x333333, stripe: 0xffffff, hud: '#ffc83d' } : S.mode === 'stage' ? STAGES[S.stage] || STAGES[1] : CUSTOM;
export const applyStage = n => { S.stage = clamp(n | 0, 1, 5); S.mode = 'stage'; };
export const syncStage = () => {};
const COMBOS = [null,
  [[1], [2], [1], [2], [1, 2], [1, 2], [3], [4], [2, 3]],
  [[1], [2], [1, 2], [1, 2], [3], [4], [1, 2, 3], [2, 3], [5, 2], [1, 4]],
  [[1], [2], [1, 2], [1, 2], [1, 1, 2], [1, 2, 3], [3, 2], [2, 3], [1, 2, 1], [5, 2], [1, 4], [1, 2, 3, 2]],
  [[1, 2], [1, 1, 2], [1, 2, 3], [1, 2, 3, 2], [5, 2], [1, 2, 5, 2], [3, 4], [2, 3, 2], [1, 6, 3, 2], [1, 2, 1, 2]],
  [[1, 2], [1, 1, 2], [1, 2, 3], [1, 2, 3, 2], [1, 6, 3, 2], [5, 2], [1, 2, 5, 2], [3, 4], [1, 2, 3, 4], [2, 3, 2], [1, 2, 1, 2], [6, 5, 2]]
];
// 지금 설정으로 계산한 난이도 값 (예전 DIFF 표와 같은 모양 + 상대 체력·훅/2연타 비율)
export const DF = () => {
  const r = R(), h = clamp(r.lvHit | 0, 1, 5), a = clamp(r.lvAtk | 0, 1, 5), tm = clamp(r.lvTime | 0, 1, 5);
  return {
    hp: [0, 110, 140, 170, 210, 250][h], ttl: [0, 2.6, 2.2, 1.85, 1.55, 1.3][tm], gap: [0, 0.75, 0.6, 0.45, 0.36, 0.3][h], combos: COMBOS[h],
    atkP: r.practice ? 0 : [0, 0.08, 0.13, 0.18, 0.24, 0.3][a], tele: [0, 1.35, 1.15, 1.0, 0.85, 0.72][a], dmg: [0, 0.7, 0.85, 1.0, 1.15, 1.3][a],
    hookP: [0, 0, 0.2, 0.3, 0.35, 0.4][a], dblP: [0, 0, 0, 0, 0.22, 0.32][a]
  };
};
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
export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export const _clampUnused = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];
export const easeOut = t => 1 - (1 - t) ** 3;
export const easeIn = t => t * t * t;
export const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));

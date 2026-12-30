// When everything happens, in one place. The picture and the sound both read this.

export const FPS = 30, BPM = 120, BEAT = 60 / BPM;
export const bar = (b, beat = 0) => (b * 4 + beat) * BEAT;
export const ROLL = 1.62, SLAM = 0.632; // how long a shutter takes to go up, and to come down
export const END = bar(54);

export const T0 = {
  rise: [bar(3), bar(3, 2), bar(4)],
  sign1: bar(2, 2),
  ask1: bar(5), say1: bar(6, 1),
  ask2: bar(8), look2: bar(9), pay2: bar(9, 2), say2: bar(10, 1),
  hello: bar(12),
  sign2: bar(13, 1),
  paper1: bar(16), slam1: bar(18, 2),
  slam3: bar(19, 2),
  paper2: bar(20, 2), throw: bar(22), keys: bar(22, 2),
  counters: bar(24), askClinic: bar(24, 2), askVan: bar(26),
  visit: bar(28), visitIn: bar(29), visitOut: bar(36),
  crooks: bar(36), sign3: bar(36, 2), sign4: bar(38), slams: Array.from({ length: 10 }, (_, i) => bar(40, i / 2)), sign5: bar(41, 3),
  train: bar(43), trainIn: bar(44), trainOut: bar(49),
  home: bar(49), end: bar(51),
};

// How each filmed page is cut into the film: real speed for presses and results, faster only for the wait.
export function cuts(name, m) {
  const list = name === "visit"
    ? [{ from: m.offer - 0.1, long: 3.2 }, { from: m.working - 0.3, to: m.count, long: 7 }, { from: m.count, long: 4.4 }]
    : [{ from: m.train - 2.2, long: 2.2 }, { from: m.train, to: m.trained - m.train > 2.3 ? m.trained : undefined, long: 2.3 }, { from: m.shift + 1.2, long: 1.8 }, { from: m.done - 1.7, long: 4.4 }];
  let at = name === "visit" ? T0.visit + 1.4 : T0.train + 1.2;
  return list.map(({ from, to = from, long }) => {
    const speed = to > from ? (to - from) / long : 1, piece = { at, end: at + long, from, speed };
    at += long;
    return piece;
  });
}

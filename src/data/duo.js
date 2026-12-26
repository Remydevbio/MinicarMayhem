/** Two players on one screen. They share one garage, so what they win together stays together. */
export const PLAYERS = [{ name: 'Player 1', color: '#ffc914' }, { name: 'Player 2', color: '#6fe9ff' }];
const COATS = ['#2456ff', '#ffc914', '#e3261b', '#17b8a6'], rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => rgb(a).reduce((s, v, i) => s + (v - rgb(b)[i]) ** 2, 0);

/** The car player 2 has picked, or another one from the garage if that is gone. */
export function secondCar(save) { const c = save.settings.duo?.car; return save.owned.includes(c) ? c : save.owned.find((id) => id !== save.current) ?? save.current; }
/** Its look. The same car twice gets a second coat of paint, so nobody follows the wrong one. */
export function secondLook(save) {
  const id = secondCar(save), look = save.look(id), mine = save.look(); if (id !== save.current) return look;
  return { ...look, paint: [...COATS].sort((a, b) => far(b, mine.paint) - far(a, mine.paint))[0], number: (mine.number + 1) % 100 };
}
/** The grid: both players side by side in the middle, `front` a little ahead. Without rivals it is just the two of them. */
export function duoGrid(players, rivals, front = 0) { const two = front ? [players[1], players[0]] : players; return rivals.length ? [...rivals.slice(0, 4), ...two, ...rivals.slice(4, 6)] : two; }

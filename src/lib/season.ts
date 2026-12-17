/** Christmas season: 1 December through 1 January. Browser and server safe. */
export function isChristmasSeason(d = new Date()) {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() === 1);
}

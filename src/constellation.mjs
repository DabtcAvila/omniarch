// The constellation of a point of the sky, from the official boundaries (Delporte 1930, as tabulated by Roman 1987,
// VizieR VI/42). The boundaries are drawn for the equinox of 1875, so the position is first carried back to 1875
// (precession, IAU 1976 angles); then the table is read in order and the first row that holds the point names it.
// bounds: [{ lo, hi (hours of right ascension), de (lower declination, degrees), con }], in the table's order.
const D2R = Math.PI / 180, AS = D2R / 3600;
export function constellationOf(bounds, ra, dec) {
  const T = -1.25, z1 = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * AS, z2 = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * AS, th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * AS;
  const a = ra * D2R, d = dec * D2R;
  const A = Math.cos(d) * Math.sin(a + z1), B = Math.cos(th) * Math.cos(d) * Math.cos(a + z1) - Math.sin(th) * Math.sin(d), C = Math.sin(th) * Math.cos(d) * Math.cos(a + z1) + Math.cos(th) * Math.sin(d);
  let h = ((Math.atan2(A, B) + z2) / D2R) / 15; if (h < 0) h += 24;
  const dd = Math.asin(C) / D2R;
  const row = bounds.find((r) => dd >= r.de && h >= r.lo && h < r.hi);
  return row ? row.con : null;
}

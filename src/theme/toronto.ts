/** Toronto. Sunrise and sunset decide day and night. */
const LAT = 43.6532;
const LNG = -79.3832;
const ZENITH = 90.833;

function dayOfYear(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [year, month, day] = parts.split("-").map(Number);
  const start = Date.UTC(year, 0, 0);
  const today = Date.UTC(year, month - 1, day);
  return Math.round((today - start) / 86400000);
}

/** Hours after midnight UTC, or null around the solstice extremes. */
function sunHour(day: number, rising: boolean) {
  const lngHour = LNG / 15;
  const t = day + ((rising ? 6 : 18) - lngHour) / 24;
  const rad = Math.PI / 180;
  const M = 0.9856 * t - 3.289;
  let L =
    M +
    1.916 * Math.sin(M * rad) +
    0.02 * Math.sin(2 * M * rad) +
    282.634;
  L = (L + 360) % 360;
  let RA = (Math.atan(0.91764 * Math.tan(L * rad)) * 180) / Math.PI;
  RA = (RA + 360) % 360;
  const Lq = Math.floor(L / 90) * 90;
  const RAq = Math.floor(RA / 90) * 90;
  RA = (RA + (Lq - RAq)) / 15;
  const sinDec = 0.39782 * Math.sin(L * rad);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosH =
    (Math.cos(ZENITH * rad) - sinDec * Math.sin(LAT * rad)) /
    (cosDec * Math.cos(LAT * rad));
  if (cosH > 1 || cosH < -1) return null;
  let H = (Math.acos(cosH) * 180) / Math.PI;
  if (rising) H = 360 - H;
  H /= 15;
  let UT = H + RA - 0.06571 * t - 6.622 - lngHour;
  UT = (UT + 24) % 24;
  return UT;
}

export function torontoIsNight(date = new Date()) {
  const day = dayOfYear(date);
  const rise = sunHour(day, true);
  const set = sunHour(day, false);
  if (rise == null || set == null) return false;
  const hours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  return hours < rise || hours >= set;
}

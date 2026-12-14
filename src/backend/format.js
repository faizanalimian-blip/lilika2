// Shared French formatting and date helpers. Plain backend module (not callable from the browser).
// Dates from "Date" CMS fields are read in UTC, so a trip on 5 February is always 5 February.

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
];
const DAY_MS = 24 * 60 * 60 * 1000;
const NBSP = ' ';
const NARROW_NBSP = ' ';

export function dayNumber(date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function addDays(date, days) {
  return new Date(dayNumber(date) + days * DAY_MS);
}

export function startOfTodayUtc() {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return today;
}

// "5 février 2027"
export function formatLongDate(date) {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

// "février 2027"
export function formatMonthLabel(date) {
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

// "2027-02", used to filter the listing by month
export function formatMonthKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

// "Du 15 au 17 janvier 2027", "Du 30 janvier au 2 février 2027", "Le 12 décembre 2026"
export function formatDateRange(start, end) {
  if (dayNumber(start) === dayNumber(end)) {
    return `Le ${formatLongDate(end)}`;
  }
  const sameMonth =
    start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear();
  const startPart = sameMonth
    ? `${start.getUTCDate()}`
    : `${start.getUTCDate()} ${MONTHS[start.getUTCMonth()]}`;
  return `Du ${startPart} au ${formatLongDate(end)}`;
}

// "3 jours · 2 nuits"
export function formatDuration(start, end) {
  const nights = Math.max(0, Math.round((dayNumber(end) - dayNumber(start)) / DAY_MS));
  const days = nights + 1;
  const daysText = `${days} ${days > 1 ? 'jours' : 'jour'}`;
  return nights > 0 ? `${daysText} · ${nights} ${nights > 1 ? 'nuits' : 'nuit'}` : daysText;
}

// A Wix image field holds "wix:image://v1/<mediaId>/<fileName>#originWidth=...".
// The booking element is not a Wix component, so it needs the public address of the picture.
export function toStaticImageUrl(value) {
  if (typeof value !== 'string' || !value) {
    return '';
  }
  if (/^https?:\/\//.test(value)) {
    return value;
  }
  const match = /^wix:image:\/\/v1\/([^/#]+)/.exec(value);
  return match ? `https://static.wixstatic.com/media/${match[1]}` : '';
}

// 290 -> "290 €", 2600 -> "2 600 €", 24.65 -> "24,65 €"
export function formatMoney(amount) {
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.001;
  const fixed = isWhole ? String(Math.round(amount)) : amount.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_NBSP);
  return `${decimals ? `${grouped},${decimals}` : grouped}${NBSP}€`;
}

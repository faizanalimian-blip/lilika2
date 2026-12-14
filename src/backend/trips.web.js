import { Permissions, webMethod } from 'wix-web-module';
import wixData from 'wix-data';

// Collections (English keys, see the CMS schema):
//   Trips:       title, slug, activity, level, startDate, endDate, location, lodging,
//                image, totalPlaces, placesTaken, detailPageUrl, published
//   TripOptions: trip (reference to Trips), label, price, sortOrder
// startDate and endDate must be "Date" fields (not "Date and Time"), read here in UTC.
const TRIPS = 'Trips';
const TRIP_OPTIONS = 'TripOptions';

// "Plus que X places" shows at this many places left, or fewer.
const LOW_PLACES_THRESHOLD = 3;

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
];
const DAY_MS = 24 * 60 * 60 * 1000;
const NBSP = ' ';
const NARROW_NBSP = ' ';

function dayNumber(date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

// "Du 15 au 17 janvier 2027", "Du 30 janvier au 2 février 2027", "Le 12 décembre 2026"
function formatDateRange(start, end) {
  const endDay = `${end.getUTCDate()} ${MONTHS[end.getUTCMonth()]} ${end.getUTCFullYear()}`;
  if (dayNumber(start) === dayNumber(end)) {
    return `Le ${endDay}`;
  }
  const sameMonth =
    start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear();
  const startPart = sameMonth
    ? `${start.getUTCDate()}`
    : `${start.getUTCDate()} ${MONTHS[start.getUTCMonth()]}`;
  return `Du ${startPart} au ${endDay}`;
}

// "3 jours · 2 nuits"
function formatDuration(start, end) {
  const nights = Math.max(0, Math.round((dayNumber(end) - dayNumber(start)) / DAY_MS));
  const days = nights + 1;
  const daysText = `${days} ${days > 1 ? 'jours' : 'jour'}`;
  return nights > 0 ? `${daysText} · ${nights} ${nights > 1 ? 'nuits' : 'nuit'}` : daysText;
}

// 290 -> "290 €", 2600 -> "2 600 €", 24.65 -> "24,65 €"
function formatMoney(amount) {
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.001;
  const fixed = isWhole ? String(Math.round(amount)) : amount.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_NBSP);
  return `${decimals ? `${grouped},${decimals}` : grouped}${NBSP}€`;
}

function placesBadge(placesLeft) {
  if (placesLeft <= 0) {
    return 'Complet';
  }
  if (placesLeft <= LOW_PLACES_THRESHOLD) {
    return `Plus que ${placesLeft} ${placesLeft > 1 ? 'places' : 'place'}`;
  }
  return `${placesLeft} places`;
}

// "À partir de 290 €" when the trip has several options, otherwise "290 € par personne".
function formatPrice(options) {
  const prices = options.map((option) => Number(option.price)).filter((price) => price > 0);
  if (!prices.length) {
    return '';
  }
  const lowest = formatMoney(Math.min(...prices));
  return options.length > 1 ? `À partir de ${lowest}` : `${lowest} par personne`;
}

function groupOptionsByTrip(options) {
  const byTrip = new Map();
  options.forEach((option) => {
    // A reference field comes back as the referenced item's id.
    const tripId = option.trip && typeof option.trip === 'object' ? option.trip._id : option.trip;
    if (!byTrip.has(tripId)) {
      byTrip.set(tripId, []);
    }
    byTrip.get(tripId).push(option);
  });
  return byTrip;
}

/**
 * Published trips that have not started yet, shaped for the listing repeater.
 * Filtering by level, activity and month is done on the page from this one list.
 */
export const getTrips = webMethod(Permissions.Anyone, async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [tripsResult, optionsResult] = await Promise.all([
    wixData.query(TRIPS).eq('published', true).ge('startDate', today).ascending('startDate').limit(100).find(),
    wixData.query(TRIP_OPTIONS).ascending('sortOrder').limit(1000).find()
  ]);

  const optionsByTrip = groupOptionsByTrip(optionsResult.items);

  return tripsResult.items.map((trip) => {
    const start = trip.startDate;
    const end = trip.endDate || trip.startDate;
    const placesLeft = Math.max(0, (Number(trip.totalPlaces) || 0) - (Number(trip.placesTaken) || 0));
    const month = start.getUTCMonth();
    const year = start.getUTCFullYear();

    return {
      _id: trip._id,
      slug: trip.slug,
      title: trip.title,
      image: trip.image,
      detailPageUrl: trip.detailPageUrl,
      level: trip.level,
      activity: trip.activity,
      dates: formatDateRange(start, end),
      duration: formatDuration(start, end),
      place: [trip.location, trip.lodging].filter(Boolean).join(' · '),
      monthKey: `${year}-${String(month + 1).padStart(2, '0')}`,
      monthLabel: `${MONTHS[month]} ${year}`,
      placesLeft,
      placesBadge: placesBadge(placesLeft),
      isFull: placesLeft === 0,
      priceText: formatPrice(optionsByTrip.get(trip._id) || [])
    };
  });
});

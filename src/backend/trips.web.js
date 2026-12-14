import { Permissions, webMethod } from 'wix-web-module';
import wixData from 'wix-data';
import {
  formatDateRange,
  formatDuration,
  formatMoney,
  formatMonthKey,
  formatMonthLabel,
  startOfTodayUtc
} from 'backend/format';
import { getPlacesLeft } from 'backend/places';

// Collections (English keys, see CMS_SCHEMA.md):
//   Trips:       title, slug, activity, level, startDate, endDate, location, lodging,
//                image, totalPlaces, manualPlacesTaken, placesBooked, detailPageUrl, published
//   TripOptions: trip (reference to Trips), label, price, sortOrder
const TRIPS = 'Trips';
const TRIP_OPTIONS = 'TripOptions';

// "Plus que X places" shows at this many places left, or fewer.
const LOW_PLACES_THRESHOLD = 3;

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
  const [tripsResult, optionsResult] = await Promise.all([
    wixData
      .query(TRIPS)
      .eq('published', true)
      .ge('startDate', startOfTodayUtc())
      .ascending('startDate')
      .limit(100)
      .find(),
    wixData.query(TRIP_OPTIONS).ascending('sortOrder').limit(1000).find()
  ]);

  const optionsByTrip = groupOptionsByTrip(optionsResult.items);

  return tripsResult.items.map((trip) => {
    const start = trip.startDate;
    const end = trip.endDate || trip.startDate;
    const placesLeft = getPlacesLeft(trip);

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
      monthKey: formatMonthKey(start),
      monthLabel: formatMonthLabel(start),
      placesLeft,
      placesBadge: placesBadge(placesLeft),
      isFull: placesLeft === 0,
      priceText: formatPrice(optionsByTrip.get(trip._id) || [])
    };
  });
});

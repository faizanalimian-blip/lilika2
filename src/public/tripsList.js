import wixLocation from 'wix-location-frontend';
import wixWindow from 'wix-window-frontend';
import { getTrips } from 'backend/trips.web';

// Element IDs this code expects on the trips listing page.
//   Repeater:       #tripsRepeater
//   Inside it:      #tripImage, #tripTitle, #tripDates, #tripDuration, #tripPlace,
//                   #tripLevel, #tripPlaces, #tripPrice, #tripButton
//   Outside it:     #levelFilter, #activityFilter, #monthFilter (dropdowns), #emptyText (text)
const BOOKING_PATH = '/reservation';
const WAITLIST_LIGHTBOX = 'Waitlist';

export async function initTripsList($w) {
  let allTrips = [];

  bindRepeater();

  try {
    allTrips = await getTrips();
  } catch (error) {
    console.error('Could not load trips', error);
    showMessage('Impossible de charger les séjours pour le moment.');
    return;
  }

  fillFilter('#levelFilter', 'Tous les niveaux', uniqueOptions(allTrips, 'level', 'level'));
  fillFilter('#activityFilter', 'Toutes les activités', uniqueOptions(allTrips, 'activity', 'activity'));
  fillFilter('#monthFilter', 'Tous les mois', uniqueOptions(allTrips, 'monthKey', 'monthLabel'));

  ['#levelFilter', '#activityFilter', '#monthFilter'].forEach((id) => {
    $w(id).onChange(applyFilters);
  });

  applyFilters();

  function bindRepeater() {
    $w('#tripsRepeater').onItemReady(($item, trip) => {
      $item('#tripImage').src = trip.image;
      $item('#tripImage').alt = trip.title;
      $item('#tripTitle').text = trip.title;
      $item('#tripDates').text = trip.dates;
      $item('#tripDuration').text = trip.duration;
      $item('#tripPlace').text = trip.place;
      $item('#tripLevel').text = trip.level || '';
      $item('#tripPlaces').text = trip.placesBadge;
      $item('#tripPrice').text = trip.priceText;
      $item('#tripButton').label = trip.isFull ? "Liste d'attente" : 'Réserver';

      $item('#tripButton').onClick(() => (trip.isFull ? openWaitlist(trip) : openBooking(trip)));
      $item('#tripImage').onClick(() => openDetails(trip));
      $item('#tripTitle').onClick(() => openDetails(trip));
    });
  }

  function applyFilters() {
    const level = $w('#levelFilter').value;
    const activity = $w('#activityFilter').value;
    const month = $w('#monthFilter').value;

    const visible = allTrips.filter(
      (trip) =>
        (!level || trip.level === level) &&
        (!activity || trip.activity === activity) &&
        (!month || trip.monthKey === month)
    );

    if (visible.length === 0) {
      showMessage('Aucun séjour ne correspond à ces filtres.');
      return;
    }
    $w('#emptyText').collapse();
    $w('#tripsRepeater').expand();
    $w('#tripsRepeater').data = visible;
  }

  function showMessage(message) {
    $w('#emptyText').text = message;
    $w('#emptyText').expand();
    $w('#tripsRepeater').collapse();
  }

  function fillFilter(selector, allLabel, options) {
    $w(selector).options = [{ label: allLabel, value: '' }, ...options];
    $w(selector).value = '';
  }

  // Distinct values in the order the trips come in (already sorted by start date).
  function uniqueOptions(trips, valueKey, labelKey) {
    const seen = new Map();
    trips.forEach((trip) => {
      if (trip[valueKey] && !seen.has(trip[valueKey])) {
        seen.set(trip[valueKey], { label: trip[labelKey], value: trip[valueKey] });
      }
    });
    return [...seen.values()];
  }

  function openBooking(trip) {
    wixLocation.to(`${BOOKING_PATH}?trip=${encodeURIComponent(trip.slug)}`);
  }

  function openWaitlist(trip) {
    wixWindow
      .openLightbox(WAITLIST_LIGHTBOX, { tripId: trip._id, tripTitle: trip.title })
      .catch((error) => console.error('Could not open the waitlist', error));
  }

  function openDetails(trip) {
    if (trip.detailPageUrl) {
      wixLocation.to(trip.detailPageUrl);
    }
  }
}

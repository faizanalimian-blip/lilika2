// Home page ("Séjours"): the trips list.
// The repeater must be named #tripsRepeater and must NOT be connected to a dataset:
// public/tripsList.js feeds it from the Trips collection (element IDs are listed in that file).
import { initTripsList } from 'public/tripsList.js';

$w.onReady(function () {
    // A problem in the list must never break the rest of the page.
    initTripsList($w).catch((error) => console.error('Trips list is not ready', error));
});

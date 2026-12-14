import wixLocation from 'wix-location-frontend';
import { getBookingConfig, createBooking } from 'backend/bookings.web';
import { getQuote } from 'backend/pricing.web';
import { joinWaitlist } from 'backend/waitlist.web';

// Bridge between the page "Réservation" (/reservation?trip=<slug>) and the custom element
// <lilika-booking> (public/custom-elements/lilika-booking.js). The element draws every step;
// this file only runs its requests on the backend and sends the answers back.
//
// Editor: one custom element on the page, tag `lilika-booking`, element ID `lilikaBooking`.
// Optional attributes can be set in the editor: cgv-url (link to the CGV page), home-url.

const ELEMENT_ID = '#lilikaBooking';

const ACTIONS = {
  getConfig: ({ slug }) => getBookingConfig(slug),
  getQuote: (payload) => getQuote(payload),
  createBooking: (payload) => createBooking(payload),
  joinWaitlist: (payload) => joinWaitlist(payload)
};

export function initBookingPage($w) {
  const element = $w(ELEMENT_ID);

  // The listeners come first, so the element's first request is never missed.
  element.on('rpc', async (event) => {
    const { id, action, payload } = event.detail || {};
    const run = ACTIONS[action];
    let reply;
    try {
      if (!run) {
        throw new Error('Action inconnue.');
      }
      reply = { id, ok: true, data: await run(payload || {}) };
    } catch (error) {
      reply = { id, ok: false, error: (error && error.message) || '' };
    }
    element.setAttribute('rpc-reply', JSON.stringify(reply));
  });

  element.on('navigate', (event) => {
    const target = event.detail && event.detail.to;
    if (target) {
      wixLocation.to(target);
    }
  });

  // Wix re-measures a custom element after an attribute is set, so the page follows its height.
  element.on('contentResize', () => element.setAttribute('ping', String(Date.now())));

  // An empty slug makes the element show "Aucun séjour sélectionné".
  element.setAttribute('slug', String(wixLocation.query.trip || ''));
}

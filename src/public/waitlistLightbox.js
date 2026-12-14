import wixWindow from 'wix-window-frontend';
import { joinWaitlist } from 'backend/waitlist.web';

// Element IDs this code expects in the "Waitlist" lightbox.
//   Text:   #waitlistTitle, #waitlistMessage
//   Inputs: #waitlistName, #waitlistEmail, #waitlistPhone (optional)
//   Button: #waitlistSubmit
// The listing page opens it with { tripId, tripTitle }.
export function initWaitlist($w) {
  const { tripId, tripTitle } = wixWindow.lightbox.getContext() || {};

  $w('#waitlistTitle').text = tripTitle ? `Liste d'attente : ${tripTitle}` : "Liste d'attente";
  $w('#waitlistMessage').collapse();

  $w('#waitlistSubmit').onClick(async () => {
    $w('#waitlistSubmit').disable();
    try {
      const result = await joinWaitlist({
        tripId,
        name: $w('#waitlistName').value,
        email: $w('#waitlistEmail').value,
        phone: $w('#waitlistPhone').value
      });
      showMessage(
        result.alreadyOnList
          ? "Vous êtes déjà sur la liste d'attente de ce séjour."
          : "Merci, nous vous préviendrons dès qu'une place se libère."
      );
    } catch (error) {
      showMessage(error.message || 'Une erreur est survenue. Merci de réessayer.');
      $w('#waitlistSubmit').enable();
    }
  });

  function showMessage(message) {
    $w('#waitlistMessage').text = message;
    $w('#waitlistMessage').expand();
  }
}

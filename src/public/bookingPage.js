import wixLocation from 'wix-location-frontend';
import { getBookingConfig, createBooking } from 'backend/bookings.web';
import { getQuote } from 'backend/pricing.web';

// One page for the whole booking, opened as /reservation?trip=<slug>. Its steps live in a
// multi-state box, so the customer never leaves the page.
//
//   #stepsBox (multi-state box) with the states
//       stepBooking, stepRegistration, stepPayment, stepConfirmation
//   Anywhere: #pageMessage (text), #errorText (text)
//
//   stepBooking:       #tripTitle, #tripDates (text)
//                      #optionDropdown, #participantsDropdown, #insuranceDropdown (dropdowns)
//                      #insuranceDescription (text), #guaranteesLink (button with a link)
//                      #paymentModeRadio (radio group), #fullPaymentNotice (text)
//                      #totalText, #insuranceText, #dueNowText, #balanceText (text)
//                      #continueButton
//   stepRegistration:  #participantsRepeater with, inside it, #participantTitle (text),
//                      #firstName, #lastName, #email, #phone, #notes,
//                      #emergencyName, #emergencyPhone (lead only),
//                      #birthDate (date picker), #birthPlace, #address, #postalCode, #city (insurance only)
//                      #termsCheckbox, #backToBookingButton, #toPaymentButton
//   stepPayment:       #methodDropdown, #instructionsText, #backToRegistrationButton,
//                      #confirmBookingButton
//   stepConfirmation:  #referenceText, #confirmationText, #instructionsRecap

const DEFAULT_ERROR = 'Une erreur est survenue. Merci de réessayer.';

export async function initBookingPage($w) {
  const state = { config: null, quote: null, quoteRequestId: 0, insured: false };

  const slug = wixLocation.query.trip;
  if (!slug) {
    return showPageMessage('Aucun séjour sélectionné.');
  }

  try {
    state.config = await getBookingConfig(slug);
  } catch (error) {
    return showPageMessage(error.message || DEFAULT_ERROR);
  }
  if (state.config.maxParticipants < 1) {
    return showPageMessage('Ce séjour est complet.');
  }

  bindParticipantsRepeater();
  fillBookingStep();
  bindEvents();
  await refreshQuote();
  return undefined;

  // ---- step 2: booking ----

  function fillBookingStep() {
    const { trip, options, insurances, maxParticipants } = state.config;

    $w('#tripTitle').text = trip.title;
    $w('#tripDates').text = trip.dates;

    $w('#optionDropdown').options = options.map((option) => ({
      label: `${option.label} · ${option.priceText}`,
      value: option._id
    }));
    $w('#optionDropdown').value = options[0]._id;
    if (options.length === 1) {
      $w('#optionDropdown').collapse();
    }

    $w('#participantsDropdown').options = Array.from({ length: maxParticipants }, (_, index) => ({
      label: String(index + 1),
      value: String(index + 1)
    }));
    $w('#participantsDropdown').value = '1';

    $w('#insuranceDropdown').options = [
      { label: 'Aucune assurance', value: '' },
      ...insurances.map((insurance) => ({ label: insurance.name, value: insurance._id }))
    ];
    $w('#insuranceDropdown').value = '';
    showInsuranceInfo();

    $w('#paymentModeRadio').options = [
      { label: 'Acompte', value: 'deposit' },
      { label: 'Totalité du séjour', value: 'full' }
    ];
    $w('#paymentModeRadio').value = 'deposit';
    $w('#fullPaymentNotice').collapse();
    $w('#errorText').collapse();
  }

  function showInsuranceInfo() {
    const insurance = state.config.insurances.find((item) => item._id === $w('#insuranceDropdown').value);
    if (!insurance) {
      $w('#insuranceDescription').collapse();
      $w('#guaranteesLink').collapse();
      return;
    }
    $w('#insuranceDescription').text = insurance.description;
    $w('#insuranceDescription').expand();
    if (insurance.infoPdfUrl) {
      $w('#guaranteesLink').link = insurance.infoPdfUrl;
      $w('#guaranteesLink').target = '_blank';
      $w('#guaranteesLink').expand();
    } else {
      $w('#guaranteesLink').collapse();
    }
  }

  function quoteRequest() {
    return {
      tripId: state.config.trip._id,
      optionId: $w('#optionDropdown').value,
      participants: Number($w('#participantsDropdown').value),
      insuranceId: $w('#insuranceDropdown').value || null,
      paymentMode: $w('#paymentModeRadio').value
    };
  }

  async function refreshQuote() {
    // Only the answer to the latest choice is shown, even if answers arrive out of order.
    state.quoteRequestId += 1;
    const requestId = state.quoteRequestId;
    try {
      const quote = await getQuote(quoteRequest());
      if (requestId !== state.quoteRequestId) {
        return;
      }
      state.quote = quote;
      showQuote(quote);
      $w('#errorText').collapse();
      $w('#continueButton').enable();
    } catch (error) {
      if (requestId !== state.quoteRequestId) {
        return;
      }
      state.quote = null;
      $w('#continueButton').disable();
      showError(error);
    }
  }

  function showQuote(quote) {
    const { display } = quote;
    $w('#totalText').text = display.total;
    $w('#insuranceText').text = display.insuranceAmount;
    $w('#dueNowText').text = display.dueNow;
    $w('#balanceText').text =
      quote.balanceDue > 0
        ? `Solde de ${display.balanceDue} à régler avant le ${display.balanceDate}`
        : 'Aucun solde à régler';

    if (quote.forcedFull) {
      $w('#paymentModeRadio').value = 'full';
      $w('#paymentModeRadio').disable();
      $w('#fullPaymentNotice').text = `Départ dans moins de ${state.config.balanceDaysBefore} jours : la totalité du séjour est à régler à l'inscription.`;
      $w('#fullPaymentNotice').expand();
    } else {
      $w('#paymentModeRadio').enable();
      $w('#fullPaymentNotice').collapse();
    }
  }

  // ---- step 3: registration ----

  function bindParticipantsRepeater() {
    $w('#participantsRepeater').onItemReady(($item, itemData, index) => {
      const isLead = index === 0;
      $item('#participantTitle').text = isLead ? 'Participant 1 · contact principal' : `Participant ${index + 1}`;
      $item('#notes').placeholder = 'Allergies, autre…';

      ['#emergencyName', '#emergencyPhone'].forEach((id) => (isLead ? $item(id).expand() : $item(id).collapse()));
      ['#birthDate', '#birthPlace', '#address', '#postalCode', '#city'].forEach((id) =>
        state.insured ? $item(id).expand() : $item(id).collapse()
      );
    });
  }

  function enterRegistration() {
    state.insured = Boolean($w('#insuranceDropdown').value);
    const count = Number($w('#participantsDropdown').value);
    $w('#participantsRepeater').data = Array.from({ length: count }, (_, index) => ({ _id: String(index + 1) }));
    $w('#errorText').collapse();
    $w('#stepsBox').changeState('stepRegistration');
  }

  function collectParticipants() {
    const people = [];
    $w('#participantsRepeater').forEachItem(($item, itemData, index) => {
      const birthDate = $item('#birthDate').value;
      people[index] = {
        firstName: $item('#firstName').value,
        lastName: $item('#lastName').value,
        email: $item('#email').value,
        phone: $item('#phone').value,
        emergencyName: $item('#emergencyName').value,
        emergencyPhone: $item('#emergencyPhone').value,
        notes: $item('#notes').value,
        birthDate: birthDate instanceof Date ? birthDate.toISOString() : '',
        birthPlace: $item('#birthPlace').value,
        address: $item('#address').value,
        postalCode: $item('#postalCode').value,
        city: $item('#city').value
      };
    });
    return people;
  }

  // ---- step 4: payment ----

  function enterPayment() {
    if (!$w('#termsCheckbox').checked) {
      return showError(new Error("Merci d'accepter les conditions générales de vente."));
    }
    const { methods } = state.config;
    $w('#methodDropdown').options = methods.map((method) => ({ label: method.label, value: method.value }));
    $w('#methodDropdown').value = methods[0].value;
    showInstructions();
    $w('#errorText').collapse();
    $w('#stepsBox').changeState('stepPayment');
    return undefined;
  }

  function showInstructions() {
    const method = state.config.methods.find((item) => item.value === $w('#methodDropdown').value);
    const hold = `Votre place est réservée pendant ${state.config.holdDays} jours en attendant votre règlement. Caroline confirme dès réception.`;
    $w('#instructionsText').text = method && method.instructions ? `${method.instructions}\n\n${hold}` : hold;
  }

  async function submitBooking() {
    $w('#confirmBookingButton').disable();
    try {
      const result = await createBooking({
        tripId: state.config.trip._id,
        optionId: $w('#optionDropdown').value,
        participants: collectParticipants(),
        insuranceId: $w('#insuranceDropdown').value || null,
        paymentMode: state.quote.paymentMode,
        paymentMethod: $w('#methodDropdown').value,
        acceptedTerms: $w('#termsCheckbox').checked
      });
      showConfirmation(result);
    } catch (error) {
      showError(error);
      $w('#confirmBookingButton').enable();
    }
  }

  // ---- step 5: confirmation ----

  function showConfirmation(result) {
    const { display } = result;
    const lines = [
      `${result.tripTitle} · ${result.dates}`,
      `${result.participantsCount} ${result.participantsCount > 1 ? 'participants' : 'participant'}`,
      `À régler maintenant : ${display.dueNow}`
    ];
    if (display.balanceDate) {
      lines.push(`Solde de ${display.balanceDue} à régler avant le ${display.balanceDate}`);
    }
    lines.push(`Votre place est réservée jusqu'au ${result.holdUntilText}.`);

    $w('#referenceText').text = `Référence : ${result.reference}`;
    $w('#confirmationText').text = lines.join('\n');
    $w('#instructionsRecap').text = result.instructions
      ? `${result.methodLabel} : ${result.instructions}`
      : result.methodLabel;
    $w('#errorText').collapse();
    $w('#stepsBox').changeState('stepConfirmation');
  }

  // ---- shared ----

  function bindEvents() {
    ['#optionDropdown', '#participantsDropdown', '#paymentModeRadio'].forEach((id) => $w(id).onChange(refreshQuote));
    $w('#insuranceDropdown').onChange(() => {
      showInsuranceInfo();
      refreshQuote();
    });
    $w('#methodDropdown').onChange(showInstructions);

    $w('#continueButton').onClick(enterRegistration);
    $w('#backToBookingButton').onClick(() => $w('#stepsBox').changeState('stepBooking'));
    $w('#toPaymentButton').onClick(enterPayment);
    $w('#backToRegistrationButton').onClick(() => $w('#stepsBox').changeState('stepRegistration'));
    $w('#confirmBookingButton').onClick(submitBooking);
  }

  function showError(error) {
    $w('#errorText').text = (error && error.message) || DEFAULT_ERROR;
    $w('#errorText').expand();
  }

  function showPageMessage(message) {
    $w('#pageMessage').text = message;
    $w('#pageMessage').expand();
    $w('#stepsBox').collapse();
  }
}

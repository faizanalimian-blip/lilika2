import { Permissions, webMethod } from 'wix-web-module';
import { calculateQuote, loadBookingContext } from 'backend/pricing';

/**
 * Live price for the booking page. The browser sends only choices (ids and counts),
 * never amounts, and gets back numbers plus ready-to-show French text.
 */
export const getQuote = webMethod(Permissions.Anyone, async (request = {}) => {
  const context = await loadBookingContext(request);
  const quote = calculateQuote({
    ...context,
    participants: Number(request.participants),
    paymentMode: request.paymentMode,
    today: new Date()
  });

  return {
    ...quote,
    balanceDueDate: quote.balanceDueDate ? quote.balanceDueDate.toISOString() : null
  };
});

import { TIME_SLOTS } from '../request/request.constants';

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  /** Lowercase words or phrases used to match a user message. */
  keywords: string[];
}

/** Platform facts that ground the assistant. Categories and areas come live from MongoDB, not from here. */
export const FAQ_ENTRIES: FaqEntry[] = [
  {
    id: 'process',
    question: 'How does a collection work?',
    answer:
      '1) The customer submits a pickup request. 2) An admin approves it and assigns an operator. 3) The operator confirms a pickup date and time slot, collects the waste and records the actual weight. 4) The final fee is calculated from the actual weight. 5) The customer pays online. 6) The operator sorts the waste, records recyclable and non-recyclable quantities and completes the request.',
    keywords: ['how does', 'process', 'steps', 'work', 'workflow', 'collection process', 'what happens'],
  },
  {
    id: 'request',
    question: 'How do I request a pickup?',
    answer:
      'Sign in as a customer, open "Request pickup", choose one or more waste categories, enter estimated weights (optional description and photo), then the pickup address, service area, preferred date and time slot. Review the estimated fee and submit.',
    keywords: ['request', 'pickup', 'book', 'schedule a', 'submit', 'order', 'collect my'],
  },
  {
    id: 'pricing',
    question: 'How is the fee calculated?',
    answer:
      'The estimated fee uses your estimated weight. After collection the operator records the actual weight and the final fee is calculated by the server as the sum of (actual weight x price per kg saved on your request). Price changes made later never affect an existing request.',
    keywords: ['fee', 'price', 'pricing', 'cost', 'charge', 'how much', 'per kg', 'estimate'],
  },
  {
    id: 'cancel',
    question: 'Can I cancel a request?',
    answer:
      'A customer can cancel while a request is Requested, Approved or Scheduled. Once collection has started it cannot be cancelled. An admin can reject a request before collection starts, with a reason.',
    keywords: ['cancel', 'cancellation', 'reject', 'rejected', 'change my request'],
  },
  {
    id: 'payment',
    question: 'How do I pay?',
    answer:
      'After collection the final fee appears on the request. Click "Pay now" to pay online in BDT through Stripe Checkout. A failed or cancelled payment can be retried. Payments are confirmed by the server, not by the page you return to.',
    keywords: ['pay', 'payment', 'stripe', 'card', 'bdt', 'taka', 'retry', 'paid'],
  },
  {
    id: 'slots',
    question: 'What pickup time slots exist?',
    answer: `Pickup time slots are ${TIME_SLOTS.join(', ')} (Bangladesh time). The operator confirms the final date and slot.`,
    keywords: ['time slot', 'slot', 'time', 'when', 'date', 'morning', 'evening'],
  },
  {
    id: 'areas',
    question: 'Where do you collect?',
    answer: 'Pickups are only available in active service areas managed by the admin. The list of areas is shown in the request form.',
    keywords: ['area', 'areas', 'where', 'location', 'city', 'district', 'zone'],
  },
  {
    id: 'recycling',
    question: 'What happens after collection?',
    answer:
      'After payment the operator sorts the waste per category and records how much was recyclable and non-recyclable and which recycling center received it. You can see this recycling summary on your request details page.',
    keywords: ['recycle', 'recycling', 'recycled', 'sorted', 'sorting', 'after collection', 'recyclable', 'center'],
  },
  {
    id: 'plastic-recycling',
    question: 'How is plastic recycled?',
    answer:
      'Plastic is sorted by type, cleaned, shredded into flakes, melted into pellets and made into new products such as bottles, packaging and fibres. Rinse containers and remove lids or food residue so the plastic stays recyclable.',
    keywords: ['plastic', 'pet bottle', 'pet bottles', 'polythene'],
  },
  {
    id: 'paper-recycling',
    question: 'How is paper recycled?',
    answer:
      'Paper and cardboard are sorted, cleaned and pulped with water, then dried into new sheets and packaging. Keep paper dry and clean, and flatten cardboard boxes to save space.',
    keywords: ['paper', 'cardboard', 'newspaper', 'magazine', 'magazines', 'carton'],
  },
  {
    id: 'glass-recycling',
    question: 'How is glass recycled?',
    answer:
      'Glass is sorted by colour, cleaned, crushed into cullet, melted and moulded into new bottles and jars. Rinse containers carefully and do not mix in mirrors, bulbs or ceramics.',
    keywords: ['glass', 'jar', 'jars', 'cullet'],
  },
  {
    id: 'metal-recycling',
    question: 'How is metal recycled?',
    answer:
      'Metal is separated by type, cleaned, shredded, melted and rolled or cast into new metal products. Aluminium cans, steel tins and clean scrap are valuable recyclables.',
    keywords: ['metal', 'aluminium', 'aluminum', 'steel', 'tin', 'scrap metal', 'can', 'cans'],
  },
  {
    id: 'ewaste-recycling',
    question: 'How should electronics be recycled?',
    answer:
      'Electronics contain recoverable metals and plastics as well as hazardous components, so they need separate handling. Keep phones, chargers, cables and small appliances out of general waste and hand them over as electronics.',
    keywords: ['electronic', 'electronics', 'e-waste', 'ewaste', 'battery', 'batteries', 'phone', 'laptop', 'charger', 'cable', 'appliance'],
  },
  {
    id: 'reduce-tips',
    question: 'How can I reduce waste?',
    answer:
      'Reduce first, then reuse, then recycle: refuse unnecessary single-use items, refill and repair where possible, separate clean recyclables, and keep food waste out of recyclable streams.',
    keywords: ['reduce', 'reuse', 'tips', 'less waste', 'avoid waste', 'waste reduction', 'sustainable'],
  },
  {
    id: 'photos',
    question: 'Can I upload a photo of my waste?',
    answer: 'Yes, a waste photo per category is optional. Use a JPEG, PNG or WebP image up to 3 MB.',
    keywords: ['photo', 'image', 'picture', 'upload'],
  },
  {
    id: 'status',
    question: 'What do the request statuses mean?',
    answer:
      'Requested (submitted), Approved (admin approved and assigned an operator), Rejected, Scheduled (operator confirmed the pickup), Collected, Awaiting payment (final fee ready), Paid, Completed (waste sorted and recycled), Cancelled.',
    keywords: ['status', 'statuses', 'mean', 'awaiting', 'scheduled', 'approved', 'completed'],
  },
];

const normalize = (value: string): string =>
  ` ${value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;

/** Best-matching FAQ entries for a message, or an empty list. */
export const findMatchingFaqs = (message: string, limit = 3): FaqEntry[] => {
  const text = normalize(message);

  return FAQ_ENTRIES.map((entry) => ({
    entry,
    score: entry.keywords.reduce((total, keyword) => (text.includes(normalize(keyword)) ? total + 1 : total), 0),
  }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
};

import { ChatInput } from './chat.validation';
import { findMatchingFaqs } from './chat.faq';
import type { PromptContext } from './chat.prompt';

const PERSONAL_QUERY =
  /\b(?:status|where|when|how much|amount|balance|paid|pending|failed|details?|history|track|number)\b.*\b(?:my|our)\s+(?:requests?|pickups?|payments?|account)\b|\b(?:my|our)\s+(?:requests?|pickups?|payments?|account)\b.*\b(?:status|where|when|how much|amount|balance|paid|pending|failed|details?|history|track|number)\b/i;

const categoryList = (categories: PromptContext['categories']): string =>
  categories.length
    ? categories
        .map((category) => {
          const examples = category.acceptedExamples.length
            ? ` Accepts: ${category.acceptedExamples.join(', ')}.`
            : '';
          return `- **${category.name}** — ৳${category.pricePerKg}/kg. ${category.description}${examples}`;
        })
        .join('\n')
    : 'No waste categories are active right now.';

const areaList = (areas: PromptContext['areas']): string => {
  if (!areas.length) return 'No service areas are active right now.';
  const byCity = new Map<string, string[]>();
  for (const area of areas) byCity.set(area.city, [...(byCity.get(area.city) ?? []), area.name]);
  return [...byCity.entries()].map(([city, names]) => `- **${city}:** ${names.join(', ')}`).join('\n');
};

/**
 * Useful, strictly grounded replies when GEMINI_API_KEY is absent (for example local development).
 * Uses only live categories/areas and the FAQ, and never claims to see customer records.
 */
export const buildFallbackReply = (
  input: ChatInput,
  context: Pick<PromptContext, 'categories' | 'areas'>
): string => {
  const message = input.message;

  if (PERSONAL_QUERY.test(message)) {
    return [
      "I can't see your requests, payments or account details. I only know EcoCycle's waste categories, service areas and general platform information.",
      'To check a request, open **My requests** in your dashboard. To check a payment, open **Payments**.',
    ].join('\n\n');
  }

  if (/\b(?:accepted|accept|waste types?|categories|what (?:do|can) you (?:collect|accept|recycle)|which waste)\b/i.test(message)) {
    return `EcoCycle collects these active waste categories:\n\n${categoryList(context.categories)}`;
  }

  if (/\b(?:areas?|service areas?|where (?:do )?you collect|locations?|cities|city|served|coverage)\b/i.test(message)) {
    return `Pickups are available in these active service areas:\n\n${areaList(context.areas)}`;
  }

  const matched = findMatchingFaqs(message, 3);
  if (matched.length) {
    const specific = matched.find((entry) => entry.id.endsWith('-recycling') && entry.id !== 'recycling');
    const selected = specific ? [specific] : matched.slice(0, 2);
    return selected.map((entry) => `**${entry.question}**\n\n${entry.answer}`).join('\n\n');
  }

  const lower = message.toLowerCase();
  const mentioned = context.categories.filter(
    (category) =>
      lower.includes(category.name.toLowerCase()) ||
      category.acceptedExamples.some((example) => lower.includes(example.toLowerCase()))
  );
  if (mentioned.length) {
    return `Here is what I know about ${mentioned.map((category) => category.name).join(' and ')}:\n\n${categoryList(mentioned)}`;
  }

  return [
    "I'm the EcoCycle Assistant. I can help with accepted waste categories, recycling, service areas, pickup requests, fees, cancellation and payment steps.",
    `Active categories: ${context.categories.map((category) => category.name).join(', ') || 'none currently'}.`,
    'Try asking: "How do I request a pickup?", "How is plastic recycled?" or "Where do you collect?"',
  ].join('\n\n');
};

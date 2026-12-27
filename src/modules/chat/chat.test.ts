import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFallbackReply } from './chat.fallback';
import { findMatchingFaqs } from './chat.faq';
import { toGeminiContents } from './chat.history';
import { buildSystemInstruction } from './chat.prompt';
import { chatSchema } from './chat.validation';

test('chatSchema trims, caps history and rejects unknown fields', () => {
  assert.equal(chatSchema.safeParse({ message: 'hi' }).success, true);
  assert.equal(chatSchema.safeParse({ message: '   ' }).success, false);
  assert.equal(chatSchema.safeParse({ message: 'x'.repeat(1001) }).success, false);
  assert.equal(chatSchema.safeParse({ message: 'hi', role: 'system' }).success, false);
  assert.equal(
    chatSchema.safeParse({ message: 'hi', history: Array(11).fill({ role: 'user', content: 'a' }) }).success,
    false
  );
});

test('toGeminiContents drops a leading assistant turn and merges same-role neighbours', () => {
  const contents = toGeminiContents(
    [
      { role: 'assistant', content: 'welcome' },
      { role: 'user', content: 'a' },
      { role: 'user', content: 'b' },
      { role: 'assistant', content: 'c' },
    ],
    'd'
  );
  assert.deepEqual(
    contents.map((c) => c.role),
    ['user', 'model', 'user']
  );
  assert.equal(contents[0].parts[0].text, 'a\n\nb');
});

test('findMatchingFaqs picks relevant platform facts', () => {
  assert.equal(findMatchingFaqs('How is the fee calculated per kg?')[0]?.id, 'pricing');
  assert.equal(findMatchingFaqs('zzz qqq').length, 0);
});

test('the system prompt carries live categories and forbids invented records', () => {
  const prompt = buildSystemInstruction({
    categories: [{ name: 'Plastic', description: 'Clean plastic', pricePerKg: 15, acceptedExamples: ['PET bottles'] }],
    areas: [{ name: 'Khilgaon', city: 'Dhaka' }],
    faqs: [],
  });
  assert.ok(prompt.includes('Plastic: ৳15 per kg'));
  assert.ok(prompt.includes('Khilgaon, Dhaka'));
  assert.ok(prompt.includes('NO access to any user'));
});

test('fallback assistant answers recycling questions and lists live data without a Gemini key', () => {
  const context = {
    categories: [
      { name: 'Plastic', description: 'Clean plastic', pricePerKg: 15, acceptedExamples: ['PET bottles'] },
      { name: 'Paper', description: 'Dry paper', pricePerKg: 10, acceptedExamples: ['Newspaper'] },
    ],
    areas: [{ name: 'Khilgaon', city: 'Dhaka' }],
  };

  assert.match(buildFallbackReply({ message: 'How is plastic recycled?', history: [] }, context), /Plastic is sorted/);
  assert.match(buildFallbackReply({ message: 'Which waste types do you accept?', history: [] }, context), /Plastic.*৳15\/kg/);
  assert.match(buildFallbackReply({ message: 'Where do you collect?', history: [] }, context), /Dhaka.*Khilgaon/);
  assert.match(
    buildFallbackReply({ message: 'What is the status of my request?', history: [] }, context),
    /can't see your requests/
  );
});

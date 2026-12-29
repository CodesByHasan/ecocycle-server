import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CATEGORY_IMAGES, categoryImageUrl } from './category.defaults';

test('placeholder category images are replaced with real photos', () => {
  assert.equal(categoryImageUrl('Plastic', 'https://placehold.co/600x400/15803d/ffffff?text=Plastic'), DEFAULT_CATEGORY_IMAGES.plastic);
  assert.equal(categoryImageUrl(' electronics ', 'https://placehold.co/600x400/7c3aed/ffffff?text=E-Waste'), DEFAULT_CATEGORY_IMAGES.electronics);
});

test('uploaded category images are kept as-is', () => {
  const uploaded = 'https://res.cloudinary.com/demo/image/upload/plastic.jpg';
  assert.equal(categoryImageUrl('Plastic', uploaded), uploaded);
});

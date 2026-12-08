import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitItems, mergeItems } from './items.ts';

test('splits on commas, new lines and semicolons', () => {
  assert.deepEqual(splitItems('Milk, Bread\nEggs;  Rice '), ['Milk', 'Bread', 'Eggs', 'Rice']);
});
test('drops blanks and list bullets', () => {
  assert.deepEqual(splitItems('- Milk\n\n• Bread\n* Eggs\n , '), ['Milk', 'Bread', 'Eggs']);
  assert.deepEqual(splitItems('   '), []);
});
test('merge skips duplicates ignoring case and keeps order', () => {
  assert.deepEqual(mergeItems(['Milk'], ['milk', 'Bread', 'BREAD', 'Eggs']), ['Milk', 'Bread', 'Eggs']);
});

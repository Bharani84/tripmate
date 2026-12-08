import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitSpoken } from './speech.ts';

test('splits a run of products with no separators', () => {
  assert.deepEqual(splitSpoken('milk eggs bread butter'), ['Milk', 'Eggs', 'Bread', 'Butter']);
});
test('spoken separators and fillers', () => {
  assert.deepEqual(splitSpoken('I need milk and eggs um also some bread comma onions'), ['Milk', 'Eggs', 'Bread', 'Onions']);
});
test('multi-word products stay whole', () => {
  assert.deepEqual(splitSpoken('peanut butter toilet paper olive oil tomato sauce'), ['Peanut butter', 'Toilet paper', 'Olive oil', 'Tomato sauce']);
});
test('quantities, brands and sizes stay with the product after them', () => {
  assert.deepEqual(splitSpoken('two kg basmati rice a dozen eggs Amul butter'), ['2 kg basmati rice', 'Dozen eggs', 'Amul butter']);
});
test('a trailing quantity joins the product before it', () => {
  assert.deepEqual(splitSpoken('rice 5 kg'), ['Rice 5 kg']);
});
test('unknown words at the end become their own item', () => {
  assert.deepEqual(splitSpoken('milk eggs and kombucha'), ['Milk', 'Eggs', 'Kombucha']);
});
test('punctuation from the browser is a break', () => {
  assert.deepEqual(splitSpoken('Milk, bread. Dishwasher tablets'), ['Milk', 'Bread', 'Dishwasher tablets']);
});
test('ten products spoken in one go', () => {
  assert.deepEqual(
    splitSpoken('milk eggs bread rice sugar onions tomatoes shampoo toothpaste and bananas'),
    ['Milk', 'Eggs', 'Bread', 'Rice', 'Sugar', 'Onions', 'Tomatoes', 'Shampoo', 'Toothpaste', 'Bananas']);
});

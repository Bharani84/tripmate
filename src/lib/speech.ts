// Turns a spoken shopping list into separate items.
// People rarely say "comma" when they speak, so "milk eggs two kg basmati rice and some tomato sauce"
// has to become ["Milk", "Eggs", "2 kg basmati rice", "Tomato sauce"]. We split in three passes:
//  1. Pauses: the browser hands back each phrase between pauses as its own chunk (done by the caller).
//  2. Spoken separators: "and", "also", "then", "plus", "comma", "next", ...
//  3. Known products: a word list of everyday items, matched longest-first, so "milk eggs bread"
//     splits into three. Words before a product (brands, sizes, quantities) stay with it.

const SEPARATORS = new Set(['and', 'also', 'then', 'plus', 'comma', 'next', 'n', '&', 'after', 'that', 'okay', 'ok', 'or']);
// Dropped wherever they appear on their own as a word.
const FILLER = new Set(['um', 'uh', 'umm', 'hmm', 'er', 'please', 'like', 'some', 'any', 'more', 'maybe']);
// Dropped only at the start of a phrase ("I need milk", "get me eggs", "add bread").
const LEADS = ['i need to buy', 'i need', 'we need', 'i want', 'we want', 'need to buy', 'need', 'buy me', 'buy', 'get me', 'get', 'add', 'we are out of', "we're out of", 'out of', 'pick up', 'grab', 'a', 'an', 'the'];

const NUMBERS: Record<string, string> = {
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12', fifteen: '15', twenty: '20', thirty: '30', fifty: '50', hundred: '100',
};

// Everyday items. Multi-word names win over single words ("peanut butter" is one item, not two).
const ITEMS = `
milk, eggs, egg, bread, butter, cheese, curd, yogurt, yoghurt, paneer, ghee, cream, ice cream, buttermilk, milk powder,
rice, basmati rice, brown rice, wheat, atta, wheat flour, flour, maida, rava, sooji, semolina, besan, oats, cornflakes, cereal, muesli, poha,
pasta, noodles, maggi, spaghetti, vermicelli, dal, toor dal, moong dal, urad dal, chana dal, masoor dal, lentils, chickpeas, chana, rajma, beans,
sugar, brown sugar, jaggery, salt, pepper, black pepper, honey, jam, peanut butter, nutella, ketchup, tomato ketchup, tomato sauce, soy sauce, chilli sauce, mayonnaise, mustard, vinegar, pickle,
oil, olive oil, cooking oil, sunflower oil, coconut oil, mustard oil, groundnut oil,
tea, green tea, coffee, tea powder, coffee powder, juice, orange juice, water, soda, coke, cold drink, soft drink, beer, wine,
biscuits, biscuit, cookies, chips, crisps, chocolate, chocolates, milk chocolate, dark chocolate, cake, snacks, namkeen, popcorn, nuts, almonds, cashews, cashew, raisins, dates, walnuts, peanuts,
apple, apples, banana, bananas, orange, oranges, mango, mangoes, grapes, lemon, lemons, lime, limes, watermelon, papaya, pineapple, pomegranate, guava, strawberries, berries, pear, pears, kiwi, fruit, fruits,
potato, potatoes, onion, onions, tomato, tomatoes, garlic, ginger, carrot, carrots, cabbage, cauliflower, broccoli, spinach, palak, lettuce, cucumber, capsicum, bell pepper, peppers, chilli, chillies, green chilli, green chillies,
peas, green peas, corn, sweet corn, mushroom, mushrooms, brinjal, eggplant, okra, bhindi, beetroot, radish, pumpkin, coriander, cilantro, mint, curry leaves, vegetables, veggies, coconut, avocado, sweet potato,
chicken, chicken breast, mutton, lamb, fish, prawns, shrimp, beef, pork, bacon, ham, sausage, sausages, salami, meat, tofu,
turmeric, chilli powder, red chilli powder, coriander powder, cumin, jeera, garam masala, masala, spices, cinnamon, cardamom, cloves, mustard seeds, bay leaves, oregano, chilli flakes,
soap, shampoo, conditioner, body wash, toothpaste, toothbrush, toothbrushes, floss, mouthwash, deodorant, razor, razors, shaving cream, lotion, sunscreen, face wash, moisturiser, moisturizer, hand wash, sanitizer, hand sanitizer,
tissues, tissue, tissue paper, toilet paper, toilet roll, toilet rolls, paper towels, kitchen roll, napkins, wet wipes, wipes, diapers, nappies, sanitary pads, pads, tampons, cotton, cotton buds,
detergent, washing powder, fabric softener, dish soap, dishwash, dishwasher tablets, bleach, phenyl, floor cleaner, cleaner, glass cleaner, sponge, sponges, scrub, garbage bags, trash bags, bin bags, foil, aluminium foil, cling film, batteries, bulb, light bulb, matches, candles, lighter,
paracetamol, crocin, dolo, ibuprofen, painkillers, medicine, medicines, tablets, vitamins, vitamin c, cough syrup, syrup, plaster, plasters, band aid, bandage, ointment, antiseptic, dettol, ors, eye drops, thermometer, mask, masks,
charger, cable, phone case, earphones, headphones, pen, pens, notebook, paper, tape, glue, stamps, envelope, envelopes, gift, flowers, dog food, cat food, pet food
`.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

const KNOWN = new Set(ITEMS);
const LONGEST = Math.max(...ITEMS.map((s) => s.split(' ').length));

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Split one spoken phrase into items. */
export function splitSpoken(text: string): string[] {
  // Treat punctuation the browser may insert as a hard break, and spoken "comma" / "full stop" likewise.
  const chunks = text.toLowerCase().replace(/\bfull stop\b|\bperiod\b/g, ',').split(/[,.;\n!?]+/);
  const out: string[] = [];
  for (const chunk of chunks) {
    const words = chunk.replace(/[^\p{L}\p{N}&'\s-]/gu, ' ').split(/\s+/).filter(Boolean).map((w) => NUMBERS[w] ?? w);
    let pending: string[] = [];
    const flush = () => { const t = stripLead(pending); if (t.length) out.push(t.join(' ')); pending = []; };
    for (let i = 0; i < words.length;) {
      const w = words[i];
      if (SEPARATORS.has(w)) { flush(); i++; continue; }
      if (FILLER.has(w)) { i++; continue; }
      // Longest known item starting here.
      let hit = 0;
      for (let n = Math.min(LONGEST, words.length - i); n > 0; n--) if (KNOWN.has(words.slice(i, i + n).join(' '))) { hit = n; break; }
      if (!hit) { pending.push(w); i++; continue; }
      pending.push(...words.slice(i, i + hit));
      i += hit;
      flush();
    }
    // Words left over with no known product after them become their own item ("paneer tikka masala").
    if (pending.length) {
      const t = stripLead(pending);
      // A lone trailing quantity like "2 kg" belongs to the item before it ("rice 2 kg").
      if (t.length && t.every(isQty) && out.length) out[out.length - 1] += ' ' + t.join(' ');
      else flush();
    }
  }
  return out.map(cap);
}

const UNITS = new Set(['kg', 'kgs', 'kilo', 'kilos', 'g', 'gm', 'gms', 'gram', 'grams', 'l', 'litre', 'litres', 'liter', 'liters', 'ml', 'packet', 'packets', 'pack', 'packs', 'dozen', 'bottle', 'bottles', 'box', 'boxes', 'bag', 'bags', 'pieces', 'piece', 'pcs', 'half']);
const isQty = (w: string) => /^\d+([.,]\d+)?$/.test(w) || UNITS.has(w);

function stripLead(words: string[]): string[] {
  let ws = words;
  for (let again = true; again && ws.length;) {
    again = false;
    for (const lead of LEADS) {
      const lw = lead.split(' ');
      if (ws.length > lw.length && lw.every((x, k) => ws[k] === x)) { ws = ws.slice(lw.length); again = true; break; }
    }
  }
  return ws;
}

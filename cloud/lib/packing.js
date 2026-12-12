'use strict';
/** Packing suggestions from trip length, forecast and interests. Pure module. */
const key = (label) => label.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * @param nights number of nights
 * @param abroad trip is outside the traveller's country (or unknown)
 * @param interests trip interests
 * @param forecast days with { minC, maxC, wet }, empty when unknown
 */
function suggest({ nights, abroad = true, interests = [], forecast = [] }) {
  const days = nights + 1;
  // Laundry beats a suitcase: cap clothes at one week.
  const clothes = Math.min(days, 7);
  const items = [];
  const add = (category, label, quantity = 1) => {
    if (!items.some((i) => key(i.label) === key(label))) items.push({ category, label, quantity });
  };

  if (abroad) add('Documents', 'Passport');
  else add('Documents', 'Photo ID');
  add('Documents', 'Travel insurance details');
  add('Documents', 'Bank card and some cash');
  if (abroad) add('Electronics', 'Plug adapter');
  add('Electronics', 'Phone charger');
  add('Electronics', 'Power bank');

  add('Clothes', 'Underwear', clothes);
  add('Clothes', 'Socks', clothes);
  add('Clothes', 'Tops', Math.min(clothes, 6));
  add('Clothes', 'Trousers or skirts', Math.max(1, Math.ceil(clothes / 3)));
  add('Clothes', 'Comfortable walking shoes');
  add('Clothes', 'Sleepwear');

  add('Toiletries', 'Toothbrush and toothpaste');
  add('Toiletries', 'Deodorant');
  add('Toiletries', 'Personal medication');
  if (nights >= 7) {
    add('Extras', 'Laundry bag');
    add('Toiletries', 'Travel detergent');
  }

  if (forecast.length) {
    const max = Math.max(...forecast.map((d) => d.maxC));
    const min = Math.min(...forecast.map((d) => d.minC));
    if (forecast.some((d) => d.wet)) {
      add('Weather', 'Rain jacket');
      add('Weather', 'Compact umbrella');
    }
    if (min < 3) {
      add('Weather', 'Warm coat');
      add('Weather', 'Gloves and hat');
      add('Weather', 'Thermal layer');
    } else if (min < 13) {
      add('Weather', 'Light jacket or sweater');
    }
    if (max >= 24) {
      add('Weather', 'Sunscreen');
      add('Weather', 'Sunglasses');
      add('Weather', 'Refillable water bottle');
    }
    if (max >= 29) add('Weather', 'Sun hat');
  } else {
    add('Weather', 'Layer for cool evenings');
    add('Weather', 'Compact umbrella');
  }

  if (interests.includes('beach')) {
    add('Activities', 'Swimwear', 2);
    add('Activities', 'Quick-dry towel');
  }
  if (interests.includes('nature')) {
    add('Activities', 'Day backpack');
    add('Activities', 'Insect repellent');
  }
  if (interests.includes('photography')) add('Activities', 'Camera and memory card');
  if (interests.includes('nightlife')) add('Activities', 'Evening outfit');
  if (interests.includes('family')) add('Activities', 'Snacks and games for children');
  return items;
}
module.exports = { suggest, key };

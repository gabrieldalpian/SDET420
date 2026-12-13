/** The app and the server keep the same small tables. These tests fail when one side changes alone. */
import { expect, test } from '@jest/globals';

import { ALERTS, EXPENSES, INTERESTS, PACES, PLACE_CATEGORIES } from '@/lib/catalog';
import { decimals } from '@/lib/format';

const server = require('../../cloud/lib/constants.js');
const serverMoney = require('../../cloud/lib/money.js');

test('currencies have the same decimals', () => {
  for (const c of ['EUR', 'USD', 'BRL', 'JPY', 'KRW', 'CLP', 'KWD', 'TND', 'ISK', 'VND', 'HUF', 'TWD']) expect([c, decimals(c)]).toEqual([c, serverMoney.decimals(c)]);
});
test('lists match', () => {
  const same = (a: string[], b: string[]) => expect([...a].sort()).toEqual([...b].sort());
  same(INTERESTS.map((i) => i.value), server.INTERESTS);
  same(PACES.map((p) => p.value), Object.keys(server.PACES));
  same(EXPENSES.map((e) => e.value), server.EXPENSE_CATEGORIES);
  same(Object.keys(ALERTS), server.NOTIFICATION_TYPES);
  same(PLACE_CATEGORIES, Object.keys(server.CATEGORIES));
});

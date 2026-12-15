import test from 'node:test';
import assert from 'node:assert/strict';
import { currencies, defaultCurrency, formatMoney, locale, paydayDistance } from '../extension/preferences.js';
import { dateKey } from '../extension/engine.js';

test('language, region suggestion and explicit denomination are independent', () => {
  for (const [tag, selected, currency] of [
    ['zh-HK','zh-CN','HKD'], ['ja-JP','ja','JPY'], ['en-GB','en','GBP'],
    ['en-US','en','USD'], ['fr-FR','en','EUR'], ['zh-CN','zh-CN','CNY']
  ]) {
    assert.equal(locale('system', tag), selected);
    assert.equal(defaultCurrency(tag), currency);
    for (const language of ['zh-CN','en','ja','ko']) {
      assert.equal(locale(language, tag), language);
      for (const code of currencies) {
        const amount = formatMoney(100000000001, code, language);
        assert.ok(amount.includes(code), amount);
        assert.equal(amount.replace(/\D/g,''), code === 'JPY' ? '1000000000' : '100000000001');
        assert.ok(formatMoney(0.01, code, language, 4).endsWith('0001'));
      }
    }
  }
});

test('paydays clamp to real month ends and count civil dates across DST and year boundaries', () => {
  for (const key of ['2023-02-28','2024-02-29','2026-04-30','2026-12-31']) {
    assert.equal(paydayDistance(key, 31), 0);
    assert.equal(paydayDistance(key, 1), 1);
    for (const invalid of [null, undefined, 0, 32, 1.5, '31']) assert.equal(paydayDistance(key, invalid), null);
  }
  for (const zone of ['Asia/Tokyo','America/New_York','Europe/London']) {
    const instant = Date.parse('2024-03-10T02:00:00Z');
    const key = dateKey(instant, zone);
    assert.equal(paydayDistance(key, 11), zone === 'America/New_York' ? 2 : 1);
  }
  for (let t = Date.UTC(2023,0,1); t < Date.UTC(2027,0,1); t += 86400000) {
    const today = new Date(t).toISOString().slice(0,10);
    for (let day = 1; day <= 31; day++) {
      const distance = paydayDistance(today, day);
      assert.ok(distance >= 0 && distance <= 31);
      const due = new Date(t + distance * 86400000);
      assert.equal(due.getUTCDate(), Math.min(day, new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth()+1, 0)).getUTCDate()));
      if (distance) assert.equal(paydayDistance(new Date(t+86400000).toISOString().slice(0,10),day), distance-1);
    }
  }
});

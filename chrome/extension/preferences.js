export const languages = ['system', 'zh-CN', 'en', 'ja', 'ko'];
export const currencies = ['CNY', 'USD', 'EUR', 'GBP', 'JPY', 'HKD'];

export function locale(language, system = globalThis.navigator?.language || 'zh-CN') {
  const tag = language && language !== 'system' ? language : system;
  const base = tag.split('-')[0].toLowerCase();
  return base === 'zh' ? 'zh-CN' : languages.includes(base) && base !== 'system' ? base : 'en';
}

// The initial suggestion uses the browser region once. Subsequent language
// selections never affect the denomination attached to a plan or a goal.
export function defaultCurrency(system = globalThis.navigator?.language || 'zh-CN') {
  const region = new Intl.Locale(system).maximize().region;
  if (region === 'HK') return 'HKD';
  if (region === 'JP') return 'JPY';
  if (region === 'GB') return 'GBP';
  if (region === 'US') return 'USD';
  if (['AT','BE','BG','CY','DE','EE','ES','FI','FR','GR','HR','IE','IT','LT','LU','LV','MT','NL','PT','SI','SK'].includes(region)) return 'EUR';
  return 'CNY';
}

const formats = new Map();
export function formatMoney(cents, currency = 'CNY', language = 'system', digits) {
  const tag = locale(language);
  const key = [tag, currency, digits].join('/');
  if (!formats.has(key)) {
    const options = { style: 'currency', currency, currencyDisplay: 'code' };
    if (digits !== undefined) {
      options.minimumFractionDigits = digits;
      options.maximumFractionDigits = digits;
    }
    formats.set(key, new Intl.NumberFormat(tag, options));
  }
  return formats.get(key).format(cents / 100);
}

// Use UTC only for arithmetic on a civil date already resolved in its zone.
export function paydayDistance(dateKey, day) {
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  const [year, month, today] = dateKey.split('-').map(Number);
  const due = m => Date.UTC(year, m - 1, Math.min(day, new Date(Date.UTC(year, m, 0)).getUTCDate()));
  const start = Date.UTC(year, month - 1, today);
  const candidate = due(month);
  return ((candidate >= start ? candidate : due(month + 1)) - start) / 86400000;
}

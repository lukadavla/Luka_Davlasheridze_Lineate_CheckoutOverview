const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' });

export const formatMoney = (cents) => money.format(cents / 100);

export const formatDateTime = (isoDate) => dateTime.format(new Date(isoDate));

export const formatCount = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

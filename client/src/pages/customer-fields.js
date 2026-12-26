export const CUSTOMER_FIELDS = [
  { name: 'name', label: 'Full name', autoComplete: 'name', missing: 'Enter your full name.' },
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    autoComplete: 'email',
    missing: 'Enter your email address.',
  },
  {
    name: 'address',
    label: 'Street address',
    autoComplete: 'street-address',
    missing: 'Enter your street address.',
  },
  {
    name: 'postalCode',
    label: 'Postal code',
    autoComplete: 'postal-code',
    missing: 'Enter your postal code.',
  },
  { name: 'city', label: 'City', autoComplete: 'address-level2', missing: 'Enter your city.' },
  {
    name: 'country',
    label: 'Country',
    autoComplete: 'country-name',
    missing: 'Enter your country.',
  },
];

/** Catches the obvious mistakes without a round trip. The server checks everything again. */
export function findMistakes(customer) {
  const mistakes = {};
  for (const { name, missing } of CUSTOMER_FIELDS) {
    if (!customer[name].trim()) mistakes[name] = missing;
  }
  if (!mistakes.email && !/^\S+@\S+\.\S+$/.test(customer.email.trim())) {
    mistakes.email = 'Enter an email address like name@example.com.';
  }
  return mistakes;
}

/** Picks the messages about form fields out of a validation error sent by the server. */
export function getServerMistakes(error) {
  if (error.code !== 'VALIDATION_ERROR') return {};
  return Object.fromEntries(
    error.details
      .filter(({ field }) => field.startsWith('customer.'))
      .map(({ field, message }) => [field.replace('customer.', ''), message]),
  );
}

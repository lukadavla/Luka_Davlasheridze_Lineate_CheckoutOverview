const CUSTOMER_KEY = 'customer';

/**
 * What was typed into the checkout form. It is kept until the tab is closed, so a look at the cart
 * or a reload does not empty the form.
 */
export function loadCustomer() {
  try {
    return JSON.parse(sessionStorage.getItem(CUSTOMER_KEY)) ?? {};
  } catch {
    return {};
  }
}

export function saveCustomer(customer) {
  try {
    sessionStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
  } catch {
    // Storage is full or blocked. The form still works, it just starts empty the next time.
  }
}

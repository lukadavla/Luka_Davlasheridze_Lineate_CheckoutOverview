/** Which statuses can follow each status. Goods that have left the store cannot be cancelled. */
const NEXT_STATUSES = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const ORDER_STATUSES = Object.keys(NEXT_STATUSES);

export const getNextStatuses = (status) => NEXT_STATUSES[status];

export const canChangeStatus = (from, to) => NEXT_STATUSES[from].includes(to);

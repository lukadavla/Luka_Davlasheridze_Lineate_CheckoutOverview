/** Short text for a quote line that cannot be ordered as it is, or null when all is well. */
export function describeProblem({ problem, stock }) {
  switch (problem) {
    case 'NOT_ENOUGH_STOCK':
      return `Only ${stock} left`;
    case 'OUT_OF_STOCK':
      return 'Sold out';
    case 'NOT_FOUND':
      return 'No longer sold';
    default:
      return null;
  }
}

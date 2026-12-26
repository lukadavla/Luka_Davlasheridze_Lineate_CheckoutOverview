import { Notice } from './Notice.jsx';

/** Shows a query's data once there is some. Until then, shows that it is loading or why it failed. */
export function Loaded({ query, placeholder, children }) {
  if (query.data) return children(query.data);
  if (!query.isError) return placeholder;

  return (
    <Notice tone="problem">
      <p>{query.error.message}</p>
      <button type="button" className="button" onClick={() => query.refetch()}>
        Try again
      </button>
    </Notice>
  );
}

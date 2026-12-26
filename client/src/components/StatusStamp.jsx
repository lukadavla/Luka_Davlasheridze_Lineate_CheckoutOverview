import styles from './StatusStamp.module.css';

export function StatusStamp({ status, size = 'small' }) {
  // The key restarts the stamping animation whenever the status changes.
  return (
    <span key={status} className={`${styles.stamp} ${styles[size]}`}>
      {status}
    </span>
  );
}

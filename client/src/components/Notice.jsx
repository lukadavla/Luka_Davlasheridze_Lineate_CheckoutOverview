import styles from './Notice.module.css';

/** A message box. "problem" interrupts screen readers, because the user has to act on it. */
export function Notice({ tone = 'info', children }) {
  return (
    <div
      role={tone === 'problem' ? 'alert' : 'status'}
      className={`${styles.notice} ${styles[tone]}`}
    >
      {children}
    </div>
  );
}

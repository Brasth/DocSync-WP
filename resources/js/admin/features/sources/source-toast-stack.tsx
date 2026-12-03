import { createElement } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

export type SourceToast = {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  message: string;
  link?: { label: string; href: string };
};

const stroke = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ToneIcon = ({ tone }: { tone: SourceToast['tone'] }): JSX.Element => {
  if (tone === 'success') {
    return <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16" {...stroke} stroke="currentColor" strokeWidth="2.5"><path d="M5 12l5 5L20 7" /></svg>;
  }

  return (
    <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16" {...stroke} stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      {tone === 'error' ? <path d="M12 8v5M12 16h.01" /> : <path d="M12 11v5M12 8h.01" />}
    </svg>
  );
};

type Props = {
  toasts: SourceToast[];
  onDismiss: (id: string) => void;
};

/**
 * Sync results, stacked in the corner of Sources. They stay until dismissed and never animate.
 * The caller announces each toast through `@wordpress/a11y`, so the items are not live regions.
 */
export const SourceToastStack = ({ toasts, onDismiss }: Props): JSX.Element | null => {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div aria-label={__('Notifications', TEXT_DOMAIN)} className="dsd-toasts" role="region">
      {toasts.map((toast) => (
        <div className={`dsd-toast dsd-toast--${toast.tone}`} key={toast.id}>
          <ToneIcon tone={toast.tone} />
          <div className="dsd-toast__body">
            <strong>{toast.title}</strong>
            <div className="dsd-meta">
              {/* One text node, so the browser shapes the line as a single run. */}
              {toast.link ? `${toast.message} ` : toast.message}
              {toast.link ? <a href={toast.link.href}>{toast.link.label}</a> : null}
            </div>
          </div>
          <button aria-label={__('Dismiss notification', TEXT_DOMAIN)} className="dsd-toast__dismiss" onClick={() => onDismiss(toast.id)} type="button">×</button>
        </div>
      ))}
    </div>
  );
};

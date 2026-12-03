import { createElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { WorkspaceSourceSummary } from '../../api';
import { formatCount, formatDayTime, parseTimestamp } from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type Props = {
  summary: WorkspaceSourceSummary;
  /** WP-Cron's last scheduled run; omitted text when unknown. */
  lastRunAt?: string;
  /** Next scheduled run; the "next" part is left out when unknown. */
  nextRunAt?: string;
  phone?: boolean;
};

/**
 * Health card. "Synced" is the exact display-state count added beside the unchanged
 * `healthy` count, which stays available to assistive technology.
 */
export const SourceHealthSummary = ({ summary, lastRunAt = '', nextRunAt = '', phone = false }: Props): JSX.Element | null => {
  if (summary.total === 0) {
    return null;
  }

  const capped = summary.capped || summary.truncated;
  const attention = summary.byStatus.Error;
  const changed = summary.byStatus.Changed;
  // With nothing failing, Docs edited since their last sync are the next thing to look at.
  const showChanged = attention === 0 && changed > 0;
  const lastRun = parseTimestamp(lastRunAt);
  const nextRun = parseTimestamp(nextRunAt);
  const healthyNote = sprintf(
    /* translators: %s: count of sources whose last recorded sync succeeded or was skipped as unchanged. */
    __('%s healthy (last sync succeeded or was unchanged).', TEXT_DOMAIN),
    formatCount(summary.healthy, capped)
  );
  const bar = (
    <div aria-hidden="true" className="dsd-bar">
      {summary.synced > 0 ? <div className="dsd-bar__seg--synced" style={{ flex: summary.synced }} /> : null}
      {summary.syncing > 0 ? <div className="dsd-bar__seg--syncing" style={{ flex: summary.syncing }} /> : null}
      {attention > 0 ? <div className="dsd-bar__seg--error" style={{ flex: attention }} /> : null}
    </div>
  );

  if (phone) {
    return (
      <section aria-label={__('Source health', TEXT_DOMAIN)} className="dsd-card dsd-health">
        <div className="dsd-num dsd-phone-stats">
          <div><div className="dsd-stat__value dsd-tone-synced">{formatCount(summary.synced, capped)}</div><div className="dsd-meta dsd-stat__label">{__('Synced', TEXT_DOMAIN)}</div></div>
          <div><div className="dsd-stat__value dsd-tone-syncing">{formatCount(summary.syncing, capped)}</div><div className="dsd-meta dsd-stat__label">{__('Syncing', TEXT_DOMAIN)}</div></div>
          <div><div className="dsd-stat__value dsd-tone-error">{formatCount(attention, capped)}</div><div className="dsd-meta dsd-stat__label">{__('Needs attention', TEXT_DOMAIN)}</div></div>
        </div>
        <span className="screen-reader-text">{healthyNote}</span>
        {bar}
      </section>
    );
  }

  return (
    <section aria-label={__('Source health', TEXT_DOMAIN)} className="dsd-card dsd-health">
      <div className="dsd-health__top">
        <div className="dsd-stats">
          <div><div className="dsd-num dsd-stat__value">{formatCount(summary.total, capped)}</div><div className="dsd-stat__label">{__('Linked Docs', TEXT_DOMAIN)}</div></div>
          <div><div className="dsd-num dsd-stat__value dsd-tone-synced">{formatCount(summary.synced, capped)}</div><div className="dsd-stat__label">{__('Synced', TEXT_DOMAIN)}</div></div>
          <div><div className="dsd-num dsd-stat__value dsd-tone-syncing">{formatCount(summary.syncing, capped)}</div><div className="dsd-stat__label">{__('Syncing', TEXT_DOMAIN)}</div></div>
          {showChanged ? (
            <div><div className="dsd-num dsd-stat__value dsd-tone-changed">{formatCount(changed, capped)}</div><div className="dsd-stat__label">{__('Changed', TEXT_DOMAIN)}</div></div>
          ) : (
            <div><div className="dsd-num dsd-stat__value dsd-tone-error">{formatCount(attention, capped)}</div><div className="dsd-stat__label">{__('Needs attention', TEXT_DOMAIN)}</div></div>
          )}
        </div>
        {lastRun ? (
          <div className="dsd-num dsd-meta">
            {nextRun
              ? sprintf(
                /* translators: 1: time of the last scheduled sync run, 2: time of the next one. */
                __('Last scheduled sync %1$s · next %2$s', TEXT_DOMAIN),
                formatDayTime(lastRun),
                formatDayTime(nextRun)
              )
              : sprintf(
                /* translators: %s: time of the last scheduled sync run. */
                __('Last scheduled sync %s', TEXT_DOMAIN),
                formatDayTime(lastRun)
              )}
          </div>
        ) : null}
      </div>
      <span className="screen-reader-text">{healthyNote}</span>
      {bar}
    </section>
  );
};

/**
 * Disconnected board: the same counts, muted, with Paused in place of Synced, and the
 * viewer's newest successful sync when one is recorded.
 */
export const SourcePausedSummary = ({ summary }: { summary: WorkspaceSourceSummary }): JSX.Element => {
  const capped = summary.capped || summary.truncated;
  const lastSynced = parseTimestamp(summary.mineLastSyncedAt);

  return (
    <section aria-label={__('Source health', TEXT_DOMAIN)} className="dsd-card dsd-health dsd-health--paused">
      <div><div className="dsd-num dsd-stat__value">{formatCount(summary.total, capped)}</div><div className="dsd-stat__label">{__('Linked Docs', TEXT_DOMAIN)}</div></div>
      <div><div className="dsd-num dsd-stat__value dsd-tone-muted">{formatCount(summary.byStatus.Paused, capped)}</div><div className="dsd-stat__label">{__('Paused', TEXT_DOMAIN)}</div></div>
      <div><div className="dsd-num dsd-stat__value dsd-tone-muted">{formatCount(summary.syncing, capped)}</div><div className="dsd-stat__label">{__('Syncing', TEXT_DOMAIN)}</div></div>
      {lastSynced ? (
        <div className="dsd-num dsd-health__aside">
          {sprintf(
            /* translators: %s: time of the viewer's most recent successful sync. */
            __('Last successful sync %s', TEXT_DOMAIN),
            formatDayTime(lastSynced)
          )}
        </div>
      ) : null}
    </section>
  );
};

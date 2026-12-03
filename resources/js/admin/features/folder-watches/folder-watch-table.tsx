import { Fragment, createElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { FolderWatchRecord } from '../../api';
import { ChevronRightIcon } from '../sources/source-row-menu';
import { formatBoardTime } from './folder-watch-format-time';
import { FolderWatchRowActions } from './folder-watch-row-actions';
import { intervalLabel, watchCreatesLabel, watchDetailUrl, watchPill } from './folder-watch-labels';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

export type FolderWatchTableHandlers = {
  busy: boolean;
  postTypeLabels: Record<string, string>;
  currentUserId: number;
  onManage: (watch: FolderWatchRecord) => void;
  /** Opens the folder with its settings drawer showing. */
  onSettings: (watch: FolderWatchRecord) => void;
  onPause: (watchId: string) => void;
  onResume: (watchId: string) => void;
  onScan: (watchId: string) => void;
  onStop: (watch: FolderWatchRecord) => void;
};

const metaLine = (watch: FolderWatchRecord, currentUserId: number): string => {
  return [
    watch.ownerUserId !== currentUserId && watch.ownerDisplayName ? watch.ownerDisplayName : '',
    (watch.parentPath ?? []).map((parent) => parent.name).join(' / '),
    watch.includeSubfolders ? __('includes subfolders', TEXT_DOMAIN) : ''
  ].filter(Boolean).join(' · ');
};

const scheduleMeta = (watch: FolderWatchRecord): string => {
  if (watch.status === 'paused') {
    return __('paused', TEXT_DOMAIN);
  }

  const next = formatBoardTime(watch.nextScanAt);

  /* translators: %s: time of the next folder scan. */
  return next ? sprintf(__('next %s', TEXT_DOMAIN), next) : '';
};

/** Docs cell: imported, importing, and failed Docs. Watch-level counts live elsewhere. */
const DocsCell = ({ watch }: { watch: FolderWatchRecord }): JSX.Element => {
  const failed = watch.failed.length;
  /* translators: %d: Docs imported as posts. */
  const counts: string[] = [sprintf(__('%d imported', TEXT_DOMAIN), watch.importedCount)];

  if (watch.pendingCount > 0) {
    /* translators: %d: Docs waiting to import. */
    counts.push(sprintf(__('%d importing', TEXT_DOMAIN), watch.pendingCount));
  }

  // One text node per run: split nodes shift glyph positions against the design.
  const lead = `${counts.join(' · ')}${failed > 0 ? ' · ' : ''}`;

  return (
    <Fragment>
      <div aria-hidden="true" className="dsd-bar dsd-bar--folder">
        {watch.importedCount > 0 ? <div className="dsd-bar__seg--synced" style={{ flex: watch.importedCount }} /> : null}
        {watch.pendingCount > 0 ? <div className="dsd-bar__seg--syncing" style={{ flex: watch.pendingCount }} /> : null}
        {failed > 0 ? <div className="dsd-bar__seg--error" style={{ flex: failed }} /> : null}
      </div>
      <span className="dsd-num dsd-meta">
        {lead}
        {failed > 0 ? (
          <a className="dsd-failed-link" href={watchDetailUrl(watch.id)}>
            {/* translators: %d: Docs that failed to import. */}
            {sprintf(__('%d failed', TEXT_DOMAIN), failed)}
          </a>
        ) : null}
      </span>
    </Fragment>
  );
};

const WatchPill = ({ watch }: { watch: FolderWatchRecord }): JSX.Element => {
  const pill = watchPill(watch.status);

  return <span className={`dsd-pill ${pill.modifier}`}><span className="dsd-dot" />{pill.label}</span>;
};

export const FolderWatchTable = ({ watches, ...handlers }: FolderWatchTableHandlers & { watches: FolderWatchRecord[] }): JSX.Element => (
  <table className="dsd-tbl">
    <thead>
      <tr>
        <th style={{ width: '32%' }}>{__('Folder', TEXT_DOMAIN)}</th>
        <th>{__('Creates', TEXT_DOMAIN)}</th>
        <th>{__('Schedule', TEXT_DOMAIN)}</th>
        <th style={{ width: '190px' }}>{__('Docs', TEXT_DOMAIN)}</th>
        <th style={{ width: '130px' }}>{__('Status', TEXT_DOMAIN)}</th>
        <th style={{ width: '90px' }}><span className="screen-reader-text">{__('Actions', TEXT_DOMAIN)}</span></th>
      </tr>
    </thead>
    <tbody>
      {watches.map((watch) => {
        const meta = metaLine(watch, handlers.currentUserId);
        const schedule = scheduleMeta(watch);

        return (
          <tr key={watch.id}>
            <td className={watch.status === 'error' ? 'is-error-rail' : undefined}>
              <a
                className="dsd-row-title"
                href={watchDetailUrl(watch.id)}
                onClick={(event) => {
                  event.preventDefault();
                  handlers.onManage(watch);
                }}
              >
                {watch.folderName}
              </a>
              {meta ? <div className="dsd-row-meta">{meta}</div> : null}
            </td>
            <td>{watchCreatesLabel(watch.postType, watch.postStatus, handlers.postTypeLabels[watch.postType])}</td>
            <td>
              {intervalLabel(watch.effectiveInterval || watch.syncInterval)}
              {schedule ? <div className="dsd-num dsd-meta">{schedule}</div> : null}
            </td>
            <td><DocsCell watch={watch} /></td>
            <td><WatchPill watch={watch} /></td>
            <td className="dsd-cell-actions">
              <FolderWatchRowActions
                busy={handlers.busy}
                onManage={() => handlers.onSettings(watch)}
                onPause={() => handlers.onPause(watch.id)}
                onResume={() => handlers.onResume(watch.id)}
                onScan={() => handlers.onScan(watch.id)}
                onStop={() => handlers.onStop(watch)}
                watch={watch}
              />
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

/** Phone: each watch is one row link to its detail, matching the Sources phone rows. */
export const FolderWatchPhoneList = ({ watches, ...handlers }: FolderWatchTableHandlers & { watches: FolderWatchRecord[] }): JSX.Element => (
  <section className="dsd-card dsd-phone-list">
    {watches.map((watch) => (
      <a
        className={watch.status === 'error' ? 'dsd-phone-row is-error-rail' : 'dsd-phone-row'}
        href={watchDetailUrl(watch.id)}
        key={watch.id}
        onClick={(event) => {
          event.preventDefault();
          handlers.onManage(watch);
        }}
      >
        <span className="dsd-phone-row__main">
          <strong className="dsd-phone-row__title">{watch.folderName}</strong>
          <span className="dsd-meta">
            {[
              watchCreatesLabel(watch.postType, watch.postStatus, handlers.postTypeLabels[watch.postType]),
              /* translators: %d: Docs imported as posts. */
              sprintf(__('%d imported', TEXT_DOMAIN), watch.importedCount)
            ].join(' · ')}
          </span>
        </span>
        <span className="dsd-phone-row__side"><WatchPill watch={watch} /><ChevronRightIcon /></span>
      </a>
    ))}
  </section>
);

import { Fragment, createElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { SourceRecord } from '../../api';
import type { ContentItem } from '../../api/journey-types';
import type { SourcesContentRow } from '../../app/use-sources-app';
import { formatEditedDate } from '../add-content/use-add-content';
import { ActivityIcon, ChevronRightIcon, EditIcon, SourceRowMenu, WarningIcon } from './source-row-menu';
import { progressValue, SourceStatusCell, StatusPillView, SyncNowButton } from './source-status-cell';
import {
  folderDetailUrl,
  formatRelative,
  isQueuedSource,
  logsUrl,
  postStatusLabel,
  reasonSentence,
  reasonShort,
  sourceDisplayStatus
} from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

/** admin: full actions. mine: editor's own rows. readOnly: Everyone's. waiting: disconnected owner. */
export type SourceRowMode = 'admin' | 'mine' | 'readOnly';

export type SourceTableContext = {
  busy: boolean;
  folderNames: Record<string, string>;
  postTypeLabels: Record<string, string>;
  /** Rows owned by a disconnected viewer render the board's "waiting" state. */
  waitingOwnerId: number | null;
  onSync: (postId: number) => void;
  onChangeDoc: (source: SourceRecord) => void;
  onDetach: (source: SourceRecord) => void;
};

const formatLabels: Record<'docx' | 'pptx' | 'pdf', string> = {
  docx: __('Word document', TEXT_DOMAIN),
  pptx: __('PowerPoint deck', TEXT_DOMAIN),
  pdf: __('PDF', TEXT_DOMAIN)
};

export const postLabel = (title: string, postId: number): string => title || sprintf(__('Post %d', TEXT_DOMAIN), postId);

const typeLabel = (context: SourceTableContext, postType: string): string => context.postTypeLabels[postType] || postType;

export { StatusPillView };

const NeutralPill = ({ label }: { label: string }): JSX.Element => (
  <span className="dsd-pill dsd-pill--neutral"><span className="dsd-dot" />{label}</span>
);

const isWaiting = (source: SourceRecord, context: SourceTableContext): boolean => {
  return context.waitingOwnerId !== null
    && source.syncOwnerUserId === context.waitingOwnerId
    && sourceDisplayStatus(source) === 'Paused';
};

const GoogleRowActions = ({ source, mode, context }: { source: SourceRecord; mode: SourceRowMode; context: SourceTableContext }): JSX.Element => {
  const status = sourceDisplayStatus(source);
  const title = postLabel(source.postTitle, source.postId);

  if (mode === 'readOnly') {
    return (
      <div className="dsd-owner-note">
        {source.syncOwnerDisplayName
          /* translators: %s: display name of the user whose Google account syncs the Doc. */
          ? sprintf(__('Synced by %s', TEXT_DOMAIN), source.syncOwnerDisplayName)
          : __('Synced by another user', TEXT_DOMAIN)}
      </div>
    );
  }

  return (
    <div className="dsd-actions">
      <SyncNowButton
        busy={context.busy}
        locked={status === 'Syncing'}
        onSync={() => context.onSync(source.postId)}
        tipId={`dsd-sync-lock-${source.postId}`}
      />
      {mode === 'admin' ? (
        <a aria-label={__('View activity', TEXT_DOMAIN)} className="dsd-ic" href={logsUrl(source.postId)}><ActivityIcon /></a>
      ) : null}
      <SourceRowMenu
        disabled={context.busy}
        locked={status === 'Syncing'}
        onChangeDoc={context.onChangeDoc}
        onDetach={context.onDetach}
        source={source}
        title={title}
      />
    </div>
  );
};

const GoogleRow = ({ row, source, mode, context }: { row: Extract<SourcesContentRow, { kind: 'google' }>; source: SourceRecord; mode: SourceRowMode; context: SourceTableContext }): JSX.Element => {
  const status = sourceDisplayStatus(source);
  const waiting = isWaiting(source, context);
  const title = postLabel(source.postTitle, source.postId);
  const folderName = source.folderWatchId ? context.folderNames[source.folderWatchId] || '' : '';
  const docTitle = `${source.googleTitle || source.googleFileId} ↗`;
  const lastSync = formatRelative(source.lastSyncedAt) ?? (status === 'Syncing' ? '—' : __('Never', TEXT_DOMAIN));
  const running = status === 'Syncing' && !isQueuedSource(source) && !waiting;
  const failed = status === 'Error' && !waiting && mode !== 'readOnly';

  return (
    <tr className={waiting ? 'is-waiting' : undefined}>
      <td className={failed ? 'is-error-rail' : running ? 'is-sync-rail' : undefined}>
        <a className="dsd-row-title" href={source.editUrl}>{title}</a>
        <div className="dsd-row-meta">
          {folderName && source.folderWatchId ? (
            <Fragment>
              {/* One text node, so the browser shapes the line as a single run. */}
              {`${[typeLabel(context, source.postType), postStatusLabel(source.postStatus), __('from', TEXT_DOMAIN)].filter(Boolean).join(' · ')} `}
              <a href={folderDetailUrl(source.folderWatchId)}>{folderName}</a>
            </Fragment>
          ) : [typeLabel(context, source.postType), postStatusLabel(source.postStatus)].filter(Boolean).join(' · ')}
        </div>
      </td>
      <td>
        {source.googleDocUrl ? (
          <a className="dsd-doc-link" href={source.googleDocUrl} rel="noreferrer" target="_blank">{docTitle}</a>
        ) : <span>{source.googleTitle || source.googleFileId}</span>}
        {row.importedFrom ? (
          <div className="dsd-row-meta">
            {sprintf(
              /* translators: %s: original uploaded file name. */
              __('Imported from %s · kept in sync', TEXT_DOMAIN),
              row.importedFrom.originalName
            )}
          </div>
        ) : null}
      </td>
      <SourceStatusCell busy={context.busy} onSync={mode === 'readOnly' || waiting ? undefined : context.onSync} source={source} />
      <td className="dsd-num dsd-cell-muted">{lastSync}</td>
      {waiting ? (
        <td className="dsd-waiting">{__('waiting', TEXT_DOMAIN)}</td>
      ) : (
        <td className="dsd-cell-actions"><GoogleRowActions context={context} mode={mode} source={source} /></td>
      )}
    </tr>
  );
};

const OneTimeRow = ({ item, mode, context }: { item: ContentItem; mode: SourceRowMode; context: SourceTableContext }): JSX.Element | null => {
  if (item.provenance.kind !== 'oneTime') {
    return null;
  }

  const provenance = item.provenance;
  const importedOn = formatEditedDate(provenance.importedAt);
  const title = postLabel(item.title, item.postId);

  return (
    <tr>
      <td>
        <a className="dsd-row-title" href={item.editUrl}>{title}</a>
        <div className="dsd-row-meta">{[typeLabel(context, item.postType), postStatusLabel(item.postStatus)].filter(Boolean).join(' · ')}</div>
      </td>
      <td>
        <span><span className="dsd-format">{provenance.format.toUpperCase()}</span>{provenance.originalName}</span>
        <div className="dsd-row-meta">
          {sprintf(
            /* translators: %s: file type such as PDF. */
            __('%s · one-time import, not synced', TEXT_DOMAIN),
            formatLabels[provenance.format]
          )}
        </div>
      </td>
      <td><NeutralPill label={__('One-time', TEXT_DOMAIN)} /></td>
      <td className="dsd-num dsd-cell-muted">
        {importedOn
          ? sprintf(
            /* translators: %s: import date. */
            __('Imported %s', TEXT_DOMAIN),
            importedOn
          )
          : __('Imported', TEXT_DOMAIN)}
      </td>
      <td className="dsd-cell-actions">
        {mode === 'readOnly' ? (
          <div className="dsd-owner-note">{__('Imported by another user', TEXT_DOMAIN)}</div>
        ) : (
          <div className="dsd-actions">
            {/* translators: %s: post title. */}
            <a aria-label={sprintf(__('Edit %s', TEXT_DOMAIN), title)} className="dsd-ic" href={item.editUrl}><EditIcon /></a>
          </div>
        )}
      </td>
    </tr>
  );
};

type TableProps = {
  rows: SourcesContentRow[];
  sourceById: Map<number, SourceRecord>;
  mode: SourceRowMode;
  context: SourceTableContext;
  /** Editor board widens the action column for the "Synced by" note. */
  wideActions?: boolean;
};

/** Syncing and Changed rows carry a detail line, so the Status column needs room for it. */
const hasDetailRow = (rows: SourcesContentRow[], sourceById: Map<number, SourceRecord>): boolean => rows.some((row) => {
  const source = row.kind === 'google' ? sourceById.get(row.postId) : undefined;
  const status = source ? sourceDisplayStatus(source) : null;

  return status === 'Syncing' || status === 'Changed';
});

export const SourcesContentTable = ({ rows, sourceById, mode, context, wideActions = false }: TableProps): JSX.Element => {
  const detailed = hasDetailRow(rows, sourceById);

  return (
  <table className="dsd-tbl">
    <thead>
      <tr>
        <th style={{ width: detailed ? '30%' : '34%' }}>{__('WordPress post', TEXT_DOMAIN)}</th>
        <th>{__('Google Doc', TEXT_DOMAIN)}</th>
        <th style={{ width: detailed ? '250px' : '150px' }}>{__('Status', TEXT_DOMAIN)}</th>
        <th style={{ width: detailed ? '110px' : '130px' }}>{__('Last sync', TEXT_DOMAIN)}</th>
        <th style={{ width: wideActions ? '150px' : '120px' }}><span className="screen-reader-text">{__('Actions', TEXT_DOMAIN)}</span></th>
      </tr>
    </thead>
    <tbody>
      {rows.map((row) => {
        if (row.kind === 'oneTime') {
          return <OneTimeRow context={context} item={row.item} key={`one-time-${row.postId}`} mode={mode} />;
        }

        const source = sourceById.get(row.postId);

        return source ? <GoogleRow context={context} key={`google-${row.postId}`} mode={mode} row={row} source={source} /> : null;
      })}
    </tbody>
  </table>
  );
};

const phoneMeta = (source: SourceRecord, context: SourceTableContext): string => {
  const status = sourceDisplayStatus(source);
  const type = typeLabel(context, source.postType);
  const relative = formatRelative(source.lastSyncedAt);
  const folderName = source.folderWatchId ? context.folderNames[source.folderWatchId] || '' : '';

  if (status === 'Syncing') {
    return [
      type,
      postStatusLabel(source.postStatus),
      /* translators: %s: Drive folder name. */
      folderName ? sprintf(__('from %s', TEXT_DOMAIN), folderName) : ''
    ].filter(Boolean).join(' · ');
  }

  if (!relative) {
    return [type, postStatusLabel(source.postStatus), __('never synced', TEXT_DOMAIN)].filter(Boolean).join(' · ');
  }

  return [type, relative].filter(Boolean).join(' · ');
};

/** Phone board: each row is one link (title, meta, status, chevron) with no nested controls. */
export const SourcesPhoneList = ({ rows, sourceById, context }: Omit<TableProps, 'mode' | 'wideActions'>): JSX.Element => (
  <section className="dsd-card dsd-phone-list">
    {rows.map((row) => {
      if (row.kind === 'oneTime') {
        const item = row.item;

        return (
          <a className="dsd-phone-row" href={item.editUrl} key={`one-time-${row.postId}`}>
            <span className="dsd-phone-row__main">
              <strong className="dsd-phone-row__title">{postLabel(item.title, item.postId)}</strong>
              <span className="dsd-meta">{[typeLabel(context, item.postType), __('one-time import', TEXT_DOMAIN)].join(' · ')}</span>
            </span>
            <span className="dsd-phone-row__side"><NeutralPill label={__('One-time', TEXT_DOMAIN)} /><ChevronRightIcon /></span>
          </a>
        );
      }

      const source = sourceById.get(row.postId);

      if (!source) {
        return null;
      }

      const status = sourceDisplayStatus(source);
      const progress = progressValue(source);

      return (
        <a className={status === 'Error' ? 'dsd-phone-row is-error-rail' : 'dsd-phone-row'} href={source.editUrl} key={`google-${row.postId}`}>
          <span className="dsd-phone-row__main">
            <strong className="dsd-phone-row__title">{postLabel(source.postTitle, source.postId)}</strong>
            <span className="dsd-meta">{phoneMeta(source, context)}</span>
            {status === 'Syncing' && !isQueuedSource(source) ? (
              /* translators: %d: sync progress percentage. */
              <span aria-label={sprintf(__('Progress %d%%', TEXT_DOMAIN), progress)} className="dsd-progress"><span style={{ width: `${progress}%` }} /></span>
            ) : null}
          </span>
          <span className="dsd-phone-row__side"><StatusPillView label={isQueuedSource(source) ? __('Queued', TEXT_DOMAIN) : undefined} status={status} /><ChevronRightIcon /></span>
        </a>
      );
    })}
  </section>
);

type BannerProps = {
  source: SourceRecord;
  phone: boolean;
  busy: boolean;
  postTypeLabel: string;
  onRetry: (postId: number) => void;
};

/** First failing row, with safe reason copy derived from `reasonCode` only. */
export const SourceErrorBanner = ({ source, phone, busy, postTypeLabel, onRetry }: BannerProps): JSX.Element => {
  const title = postLabel(source.postTitle, source.postId);

  if (phone) {
    return (
      <section className="dsd-alert dsd-alert--phone" role="alert">
        <p className="dsd-alert__text">
          <strong>{title}</strong>
          {` ${sprintf(
            /* translators: 1: short failure reason, 2: post type such as "page". */
            __('can\'t sync: %1$s Your %2$s is unchanged.', TEXT_DOMAIN),
            reasonShort(source.reasonCode),
            (postTypeLabel || __('post', TEXT_DOMAIN)).toLowerCase()
          )}`}
        </p>
        <div className="dsd-alert__buttons">
          <button className="dsd-btn" disabled={busy} onClick={() => onRetry(source.postId)} type="button">{__('Retry', TEXT_DOMAIN)}</button>
          <a className="dsd-btn" href={logsUrl(source.postId)}>{__('Details', TEXT_DOMAIN)}</a>
        </div>
      </section>
    );
  }

  return (
    <section className="dsd-alert" role="alert">
      <WarningIcon />
      <p className="dsd-alert__text">
        <strong>{title}</strong>
        {/* One text node, so the browser shapes the sentence as a single run. */}
        {` ${sprintf(
          /* translators: %s: failure reason sentence. */
          __('can\'t sync — %s Your WordPress content is untouched.', TEXT_DOMAIN),
          reasonSentence(source.reasonCode)
        )}`}
      </p>
      <button className="dsd-btn dsd-btn--small" disabled={busy} onClick={() => onRetry(source.postId)} type="button">{__('Retry', TEXT_DOMAIN)}</button>
      <a className="dsd-alert__details" href={logsUrl(source.postId)}>{__('Details', TEXT_DOMAIN)}</a>
    </section>
  );
};

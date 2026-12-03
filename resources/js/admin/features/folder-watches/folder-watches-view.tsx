import { Fragment, createElement, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import type { FolderStopMembers, FolderWatchRecord, WorkspaceResponse } from '../../api';
import { CronHealthBanner } from '../../shared/ui/cron-health-banner';
import { FilterChip, SourceSearch } from '../sources/source-filter-bar';
import { formatCount } from '../sources/source-status';
import { FolderWatchStopDialog } from './folder-watch-stop-dialog';
import { FolderWatchPhoneList, FolderWatchTable } from './folder-watch-table';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type StatusChip = 'all' | 'importing' | 'error' | 'paused';

type Props = {
  busy: boolean;
  phone: boolean;
  watches: FolderWatchRecord[];
  workspace: WorkspaceResponse;
  currentUserId: number;
  onCreateWatch: () => void;
  onManage: (watch: FolderWatchRecord) => void;
  onSettings: (watch: FolderWatchRecord) => void;
  onPause: (watchId: string) => Promise<void>;
  onResume: (watchId: string) => Promise<void>;
  onScan: (watchId: string) => Promise<void>;
  onStop: (watch: FolderWatchRecord, members: FolderStopMembers) => Promise<void>;
};

/**
 * Folders board: watch counts (folders) and Doc counts (documents) are separate units,
 * and a paused watch is shown as Paused, never as failed.
 */
export const FolderWatchesView = ({
  busy,
  phone,
  watches,
  workspace,
  currentUserId,
  onCreateWatch,
  onManage,
  onSettings,
  onPause,
  onResume,
  onScan,
  onStop
}: Props): JSX.Element => {
  const [search, setSearch] = useState('');
  const [chip, setChip] = useState<StatusChip>('all');
  const [stopWatch, setStopWatch] = useState<FolderWatchRecord | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const summary = workspace.folderWatches;
  const capped = Boolean(summary?.truncated);
  const watchTotal = summary ? summary.watches.total : watches.length;
  const postTypeLabels = useMemo(() => Object.fromEntries(workspace.availablePostTypes.map((item) => [item.name, item.label])), [workspace]);
  const countFor = (status: StatusChip): number => status === 'all' ? watches.length : watches.filter((watch) => watch.status === status).length;
  const allDrafts = watches.every((watch) => watch.postStatus !== 'publish');

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return watches.filter((watch) => {
      if (chip !== 'all' && watch.status !== chip) {
        return false;
      }

      return !needle
        || watch.folderName.toLowerCase().includes(needle)
        || (watch.ownerDisplayName || '').toLowerCase().includes(needle);
    });
  }, [chip, search, watches]);

  const handlers = {
    busy,
    postTypeLabels,
    currentUserId,
    onManage,
    onSettings,
    onPause: (watchId: string) => void onPause(watchId),
    onResume: (watchId: string) => void onResume(watchId),
    onScan: (watchId: string) => void onScan(watchId),
    onStop: setStopWatch
  };

  const chips = (
    <Fragment>
      <FilterChip count={String(countFor('all'))} label={__('All', TEXT_DOMAIN)} on={chip === 'all'} onClick={() => setChip('all')} />
      <FilterChip count={String(countFor('importing'))} label={__('Importing', TEXT_DOMAIN)} on={chip === 'importing'} onClick={() => setChip('importing')} />
      <FilterChip count={String(countFor('error'))} label={__('Failed', TEXT_DOMAIN)} on={chip === 'error'} onClick={() => setChip('error')} />
      <FilterChip count={String(countFor('paused'))} label={__('Paused', TEXT_DOMAIN)} on={chip === 'paused'} onClick={() => setChip('paused')} />
    </Fragment>
  );

  return (
    <Fragment>
      <CronHealthBanner health={workspace.cronHealth} />
      <section aria-label={__('Folder health', TEXT_DOMAIN)} className="dsd-card dsd-health dsd-health--row">
        <div className="dsd-stats">
          <div><div className="dsd-num dsd-stat__value">{formatCount(watchTotal, capped)}</div><div className="dsd-stat__label">{__('Watched folders', TEXT_DOMAIN)}</div></div>
          <div><div className="dsd-num dsd-stat__value">{formatCount(summary?.documents.imported ?? 0, capped)}</div><div className="dsd-stat__label">{__('Docs imported', TEXT_DOMAIN)}</div></div>
          <div><div className="dsd-num dsd-stat__value dsd-tone-syncing">{formatCount(summary?.documents.pending ?? 0, capped)}</div><div className="dsd-stat__label">{__('Importing', TEXT_DOMAIN)}</div></div>
          <div><div className="dsd-num dsd-stat__value dsd-tone-error">{formatCount(summary?.documents.failed ?? 0, capped)}</div><div className="dsd-stat__label">{__('Failed', TEXT_DOMAIN)}</div></div>
        </div>
        <div className="dsd-meta">
          {allDrafts
            ? __('New Docs in a watched folder become drafts automatically.', TEXT_DOMAIN)
            : __('New Docs in a watched folder become posts automatically.', TEXT_DOMAIN)}{' '}
          <button aria-expanded={helpOpen} className="dsd-link-button" onClick={() => setHelpOpen((open) => !open)} type="button">{__('How folders work', TEXT_DOMAIN)}</button>
        </div>
      </section>
      {helpOpen ? (
        <p className="dsd-help">{__('Each scan lists the Google Docs in the folder (and its subfolders when included) and creates a post for each new Doc with the folder\'s settings. Excluded Docs are skipped. Posts then sync like any other source.', TEXT_DOMAIN)}</p>
      ) : null}

      {watches.length === 0 ? (
        <section className="dsd-card dsd-folders-empty">
          <p>{__('No Drive folders are watched yet. Watch a folder and every Google Doc in it becomes a post.', TEXT_DOMAIN)}</p>
          <button className="dsd-btn dsd-btn--primary" disabled={busy} onClick={onCreateWatch} type="button">{__('Watch a folder', TEXT_DOMAIN)}</button>
        </section>
      ) : phone ? (
        <Fragment>
          <div aria-label={__('Filter folders', TEXT_DOMAIN)} className="dsd-chips-scroll" role="group">{chips}</div>
          <FolderWatchPhoneList watches={visible} {...handlers} />
        </Fragment>
      ) : (
        <section className="dsd-card">
          <div className="dsd-toolbar">
            <div aria-label={__('Filter folders', TEXT_DOMAIN)} className="dsd-toolbar__group" role="group">{chips}</div>
            <SourceSearch label={__('Search folders', TEXT_DOMAIN)} onSearch={setSearch} placeholder={__('Search folders', TEXT_DOMAIN)} value={search} />
          </div>
          {visible.length > 0 ? (
            <FolderWatchTable watches={visible} {...handlers} />
          ) : (
            <div className="dsd-table-note">{__('No folders match these filters.', TEXT_DOMAIN)}</div>
          )}
        </section>
      )}

      <FolderWatchStopDialog
        busy={busy}
        onCancel={() => setStopWatch(null)}
        onStop={(watch, members) => {
          // Parent action hook records the error notice and rethrows; keep dialog open for retry.
          void onStop(watch, members)
            .then(() => setStopWatch(null))
            .catch(() => undefined);
        }}
        watch={stopWatch}
      />
    </Fragment>
  );
};

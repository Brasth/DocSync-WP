import { Fragment, createElement, useEffect, useRef, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import type { ReactNode, RefObject } from 'react';

import type { FolderStopMembers, FolderWatchRecord, UpdateFolderWatchPayload } from '../../api';
import { RowMenu, SyncIcon, type RowMenuItem } from '../sources/source-row-menu';
import { FolderWatchEditForm, type FolderWatchEditDraft } from './folder-watch-edit-form';
import { formatBoardTime, formatScanLine } from './folder-watch-format-time';
import { FolderGlyph, FolderWatchHierarchy } from './folder-watch-hierarchy';
import { FolderWatchInventoryPanel } from './folder-watch-inventory-panel';
import { foldersScreenUrl, intervalLabel, watchCreatesLabel } from './folder-watch-labels';
import { folderWatchMenuItems } from './folder-watch-row-actions';
import { FolderWatchSelectionBar } from './folder-watch-selection-bar';
import { FolderWatchSettingsDrawer } from './folder-watch-settings-drawer';
import { FolderWatchStopDialog } from './folder-watch-stop-dialog';
import { buildUpdatePayload, draftFromWatch } from './folder-watch-update-helpers';
import { useFolderWatchInventory, type FolderWatchInventoryState } from './use-folder-watch-inventory';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

const phoneFrameStyle = {
  display: 'flex',
  flexDirection: 'column' as const,
  position: 'relative' as const,
  minHeight: 0,
  flex: '1 1 auto',
  overflow: 'hidden'
};

const phoneContentStyle = {
  flex: '1 1 auto',
  minHeight: 0,
  overflow: 'auto' as const,
  position: 'relative' as const,
  padding: '14px 12px 90px'
};

export type FolderWatchDetailViewProps = {
  attentionCount: number;
  busy: boolean;
  draft: FolderWatchEditDraft;
  /** Desktop left tree; phone keeps its own folder/status select. */
  hierarchyPanel?: ReactNode;
  inventory: FolderWatchInventoryState;
  menuItems: RowMenuItem[];
  phone: boolean;
  postTypeLabel: string;
  readOnly: boolean;
  /** Phone frame sibling outside the scroll child; desktop keeps the card-bottom bar. */
  selectionBar?: ReactNode;
  /** Whether the settings drawer is open; the phone Settings button reflects it. */
  settingsOpen: boolean;
  /** Receives focus when the drawer closes: the phone Settings button, or the page heading on desktop. */
  settingsReturnRef: RefObject<HTMLElement>;
  watch: FolderWatchRecord;
  onBack: () => void;
  onDraftChange: (draft: FolderWatchEditDraft) => void;
  onInclude: (fileId: string) => void;
  onFolderExcluded: (folderId: string, excluded: boolean) => void;
  onPause: () => void;
  onResume: () => void;
  onScan: () => void;
  onStopRequest: () => void;
  onToggleSettings: () => void;
};

const AttentionPill = ({ count }: { count: number }): JSX.Element | null => {
  if (count <= 0) {
    return null;
  }

  return (
    <span className="dsd-pill dsd-pill--error">
      <span className="dsd-dot" />
      {sprintf(
        /* translators: %d: Docs in this folder that need attention. */
        _n('%d needs attention', '%d need attention', count, TEXT_DOMAIN),
        count
      )}
    </span>
  );
};

const DriveLink = ({ watch }: { watch: FolderWatchRecord }): JSX.Element | null => {
  if (!watch.webViewLink) {
    return null;
  }

  return (
    <a className="dsd-link" href={watch.webViewLink} rel="noreferrer" target="_blank">
      {`${__('Open in Drive', TEXT_DOMAIN)} ↗`}
    </a>
  );
};

const phoneMeta = (watch: FolderWatchRecord, postTypeLabel: string): string => {
  const schedule = intervalLabel(watch.effectiveInterval || watch.syncInterval).toLocaleLowerCase();
  const next = watch.status === 'paused' ? '' : formatBoardTime(watch.nextScanAt);

  return [
    watchCreatesLabel(watch.postType, watch.postStatus, postTypeLabel),
    sprintf(
      /* translators: %s: folder scan interval, such as daily. */
      __('scans %s', TEXT_DOMAIN),
      schedule
    ),
    watch.status === 'paused'
      ? __('paused', TEXT_DOMAIN)
      : next
        ? sprintf(
          /* translators: %s: time of the next folder scan. */
          __('next %s', TEXT_DOMAIN),
          next
        )
        : ''
  ].filter(Boolean).join(' · ');
};

const BackLink = ({ onBack, phone }: { onBack: () => void; phone: boolean }): JSX.Element => (
  <a
    className="dsd-back"
    href={foldersScreenUrl}
    onClick={(event) => {
      event.preventDefault();
      onBack();
    }}
  >
    {phone ? __('← Folders', TEXT_DOMAIN) : __('Folders', TEXT_DOMAIN)}
  </a>
);

const PropertyForm = ({
  busy,
  draft,
  postType,
  postTypeLabel,
  readOnly,
  onDraftChange
}: Pick<FolderWatchDetailViewProps, 'busy' | 'draft' | 'postTypeLabel' | 'readOnly' | 'onDraftChange'> & { postType: string }): JSX.Element => (
  <FolderWatchEditForm
    busy={busy}
    draft={draft}
    onChange={onDraftChange}
    postType={postType}
    postTypeLabel={postTypeLabel}
    readOnly={readOnly}
  />
);

/**
 * Folder detail board. Phone keeps the scrolling content separate from the frame
 * so the selection toolbar can sit on the frame rather than inside the scroll.
 */
export const FolderWatchDetailView = ({
  attentionCount,
  busy,
  draft,
  hierarchyPanel = null,
  inventory,
  menuItems,
  phone,
  postTypeLabel,
  readOnly,
  selectionBar = null,
  settingsOpen,
  settingsReturnRef,
  watch,
  onBack,
  onDraftChange,
  onInclude,
  onFolderExcluded,
  onPause,
  onResume,
  onScan,
  onStopRequest,
  onToggleSettings
}: FolderWatchDetailViewProps): JSX.Element => {
  const scanLine = formatScanLine(watch.lastScanAt, watch.nextScanAt, watch.status === 'paused');
  const paused = watch.status === 'paused';
  const form = (
    <PropertyForm
      busy={busy}
      draft={draft}
      onDraftChange={onDraftChange}
      postType={watch.postType}
      postTypeLabel={postTypeLabel}
      readOnly={readOnly}
    />
  );
  const inventoryPanel = (
    <FolderWatchInventoryPanel
      busy={busy}
      inventory={inventory}
      onFolderExcluded={onFolderExcluded}
      onInclude={onInclude}
      parentPath={watch.parentPath}
      phone={phone}
      readOnly={readOnly}
      showSelectionBar={!phone}
    />
  );
  const notice = (
    <Fragment>
      {watch.lastError ? <p className="dsd-inv__error" role="alert">{watch.lastError}</p> : null}
      {readOnly ? <p className="dsd-meta">{__('Only the owner can change this folder. You can view its Docs.', TEXT_DOMAIN)}</p> : null}
    </Fragment>
  );

  if (phone) {
    return (
      <div className="dsd-phone-folder" style={phoneFrameStyle}>
        <div className="dsd-phone-folder__content" style={phoneContentStyle}>
          <div className="dsd-folder-detail__identity">
            <BackLink onBack={onBack} phone />
            <div className="dsd-folder-detail__title">
              <h1>{watch.folderName}</h1>
              <AttentionPill count={attentionCount} />
            </div>
            <p className="dsd-m dsd-num">{phoneMeta(watch, postTypeLabel)}</p>
            {readOnly && watch.ownerDisplayName ? <p className="dsd-meta">{watch.ownerDisplayName}</p> : null}
          </div>
          <div className="dsd-folder-detail__phone-actions">
            {!readOnly ? (
              paused ? (
                <button className="dsd-btn dsd-btn--primary" disabled={busy} onClick={onResume} type="button">{__('Resume', TEXT_DOMAIN)}</button>
              ) : (
                <button className="dsd-btn dsd-btn--primary" disabled={busy} onClick={onScan} type="button">{__('Scan now', TEXT_DOMAIN)}</button>
              )
            ) : null}
            <button aria-expanded={settingsOpen} aria-haspopup="dialog" className="dsd-btn" disabled={busy} onClick={onToggleSettings} ref={settingsReturnRef as RefObject<HTMLButtonElement>} type="button">{__('Settings', TEXT_DOMAIN)}</button>
            {menuItems.length > 0 ? (
              <RowMenu
                disabled={busy && !readOnly}
                items={menuItems}
                label={sprintf(
                  /* translators: %s: Drive folder name. */
                  __('%s actions', TEXT_DOMAIN),
                  watch.folderName
                )}
                triggerClassName="dsd-btn"
                triggerContent="⋯"
              />
            ) : null}
          </div>
          {notice}
          {inventoryPanel}
        </div>
        {selectionBar}
      </div>
    );
  }

  return (
    <div className="dsd-folder-detail">
      <div className="dsd-folder-detail__head">
        <div className="dsd-folder-detail__identity">
          <nav aria-label={__('Breadcrumb', TEXT_DOMAIN)} className="dsd-crumb">
            <BackLink onBack={onBack} phone={false} />
            <span aria-hidden="true">/</span>
            <span aria-current="page">{watch.folderName}</span>
          </nav>
          <div className="dsd-folder-detail__title">
            <span className="dsd-fi dsd-fi--folder">
              <FolderGlyph filled size={20} />
            </span>
            <h1 ref={settingsReturnRef as RefObject<HTMLHeadingElement>} tabIndex={-1}>{watch.folderName}</h1>
            <AttentionPill count={attentionCount} />
          </div>
          {readOnly && watch.ownerDisplayName ? <p className="dsd-meta">{watch.ownerDisplayName}</p> : null}
          <div className="dsd-folder-detail__props">
            <DriveLink watch={watch} />
            <span aria-hidden="true" className="dsd-props__sep">|</span>
            {form}
          </div>
        </div>
        <div className="dsd-folder-detail__aside">
          {!readOnly ? (
            <div className="dsd-folder-detail__actions">
              {paused ? (
                <button className="dsd-btn" disabled={busy} onClick={onResume} type="button">{__('Resume', TEXT_DOMAIN)}</button>
              ) : (
                <button className="dsd-btn" disabled={busy} onClick={onPause} type="button">{__('Pause', TEXT_DOMAIN)}</button>
              )}
              <button className="dsd-btn dsd-btn--danger" disabled={busy} onClick={onStopRequest} type="button">{__('Stop watching…', TEXT_DOMAIN)}</button>
              <button className="dsd-btn dsd-btn--primary" disabled={busy || paused} onClick={onScan} type="button">
                <SyncIcon size={14} width={2.5} />
                {__('Scan now', TEXT_DOMAIN)}
              </button>
            </div>
          ) : null}
          {scanLine ? <p className="dsd-num dsd-folder-detail__timing">{scanLine}</p> : null}
        </div>
      </div>
      {notice}
      <div className="dsd-card dsd-folder-grid">
        {hierarchyPanel}
        {inventoryPanel}
      </div>
    </div>
  );
};

/** `&settings=1` on the Folders address opens the drawer with the page. */
const settingsRequested = (): boolean => new URLSearchParams(window.location.search).get('settings') === '1';

/** Closing the drawer drops the flag, so reloading the page keeps it closed. */
const clearSettingsRequest = (): void => {
  const url = new URL(window.location.href);

  if (url.searchParams.has('settings')) {
    url.searchParams.delete('settings');
    window.history.replaceState(window.history.state, '', url.toString());
  }
};

type PageProps = {
  busy: boolean;
  currentUserId: number;
  phone: boolean;
  postTypeLabel?: string;
  watch: FolderWatchRecord;
  onBack: () => void;
  onPause: (watchId: string) => Promise<void>;
  onResume: (watchId: string) => Promise<void>;
  onSave: (watchId: string, payload: UpdateFolderWatchPayload) => Promise<FolderWatchRecord>;
  onScan: (watchId: string) => Promise<void>;
  onStop: (watch: FolderWatchRecord, members: FolderStopMembers) => Promise<void>;
};

export const FolderWatchDetailPage = ({
  busy,
  currentUserId,
  phone,
  postTypeLabel = '',
  watch,
  onBack,
  onPause,
  onResume,
  onSave,
  onScan,
  onStop
}: PageProps): JSX.Element => {
  const inventory = useFolderWatchInventory(watch);
  const [draft, setDraft] = useState<FolderWatchEditDraft>(() => draftFromWatch(watch));
  const [settingsOpen, setSettingsOpen] = useState(settingsRequested);
  const [saveError, setSaveError] = useState('');
  const mounted = useRef(false);
  const settingsReturnRef = useRef<HTMLElement>(null);
  const [stopTarget, setStopTarget] = useState<FolderWatchRecord | null>(null);
  const requestedDraft = useRef<FolderWatchEditDraft | null>(null);
  const ownedByOther = typeof watch.ownerUserId === 'number' && watch.ownerUserId !== currentUserId;
  const readOnly = ownedByOther || inventory.overview.readOnly;
  const attentionCount = inventory.overview.byStatus ? inventory.overview.byStatus.Error : watch.failed.length;

  useEffect(() => {
    // The first render keeps a drawer opened by the page address; a different watch starts closed.
    if (mounted.current) {
      setSettingsOpen(false);
    }

    mounted.current = true;
    setDraft(draftFromWatch(watch));
    setSaveError('');
    setStopTarget(null);
  }, [watch.id]);

  const commitDraft = (next: FolderWatchEditDraft) => {
    setDraft(next);

    if (readOnly || busy) {
      return;
    }

    const payload = buildUpdatePayload(watch, next, watch.excludedFileIds ?? []);

    if (Object.keys(payload).length === 0) {
      return;
    }

    requestedDraft.current = next;
    setSaveError('');
    void onSave(watch.id, payload).then((updated) => {
      if (requestedDraft.current === next) {
        setDraft(draftFromWatch(updated));
      }
    }).catch((caught: unknown) => {
      // Nothing was saved, so show the stored value again instead of the rejected one.
      if (requestedDraft.current === next) {
        setDraft(draftFromWatch(watch));
        setSaveError(caught instanceof Error && caught.message ? caught.message : __('Action failed.', TEXT_DOMAIN));
      }
    });
  };

  const includeDocument = (fileId: string) => {
    if (readOnly || busy) {
      return;
    }

    const excluded = watch.excludedFileIds ?? [];

    if (!excluded.includes(fileId)) {
      return;
    }

    void onSave(watch.id, { excludedFileIds: excluded.filter((id) => id !== fileId) })
      .then(() => inventory.reload())
      .catch(() => undefined);
  };

  const setFolderExcluded = (folderId: string, excluded: boolean) => {
    if (readOnly || busy) {
      return;
    }

    const current = watch.excludedFolderIds ?? [];
    const next = excluded ? [...current.filter((id) => id !== folderId), folderId] : current.filter((id) => id !== folderId);

    void onSave(watch.id, { excludedFolderIds: next })
      .then(() => inventory.reload())
      .catch(() => undefined);
  };

  const pause = () => {
    if (readOnly || busy || watch.status === 'paused') {
      return;
    }

    void onPause(watch.id);
  };

  const resume = () => {
    if (readOnly || busy || watch.status !== 'paused') {
      return;
    }

    void onResume(watch.id);
  };

  const scan = () => {
    if (readOnly || busy || watch.status === 'paused') {
      return;
    }

    void onScan(watch.id);
  };

  const requestStop = () => {
    if (readOnly || busy) {
      return;
    }

    setStopTarget(watch);
  };

  const menuItems = folderWatchMenuItems(watch, {
    onManage: () => setSettingsOpen(true),
    onPause: pause,
    onResume: resume,
    onStop: requestStop
  }).filter((item) => !readOnly || (item.kind === 'item' && (item.key === 'posts' || item.key === 'drive')));

  const hierarchyPanel = phone ? null : (
    <FolderWatchHierarchy
      capped={inventory.overview.overflow}
      counts={inventory.overview.byStatus}
      folders={inventory.overview.folders}
      loaded={inventory.overview.loaded}
      onView={inventory.openView}
      view={inventory.view}
    />
  );

  const selectionBar = phone && !readOnly ? (
    <FolderWatchSelectionBar
      busy={busy || inventory.acting}
      count={inventory.selected.length}
      onAction={(action) => void inventory.runAction(action)}
      onClear={inventory.clearSelection}
      phone
    />
  ) : null;

  return (
    <Fragment>
      <FolderWatchDetailView
        attentionCount={attentionCount}
        busy={busy}
        draft={draft}
        hierarchyPanel={hierarchyPanel}
        inventory={inventory}
        menuItems={menuItems}
        onBack={onBack}
        onDraftChange={commitDraft}
        onFolderExcluded={setFolderExcluded}
        onInclude={includeDocument}
        onPause={pause}
        onResume={resume}
        onScan={scan}
        onStopRequest={requestStop}
        onToggleSettings={() => setSettingsOpen((open) => !open)}
        phone={phone}
        postTypeLabel={postTypeLabel}
        readOnly={readOnly}
        selectionBar={selectionBar}
        settingsOpen={settingsOpen}
        settingsReturnRef={settingsReturnRef}
        watch={watch}
      />
      <FolderWatchSettingsDrawer
        busy={busy}
        draft={draft}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          settingsReturnRef.current?.focus();
        }}
        onDraftChange={commitDraft}
        onOpenChange={(open) => {
          setSettingsOpen(open);

          if (!open) {
            setSaveError('');
            clearSettingsRequest();
          }
        }}
        onPause={pause}
        onResume={resume}
        onStopRequest={() => {
          // The stop confirmation replaces the drawer rather than stacking on it.
          setSettingsOpen(false);
          setSaveError('');
          clearSettingsRequest();
          requestStop();
        }}
        open={settingsOpen}
        postTypeLabel={postTypeLabel}
        readOnly={readOnly}
        saveError={saveError}
        watch={watch}
      />
      <FolderWatchStopDialog
        busy={busy}
        onCancel={() => setStopTarget(null)}
        onStop={(target, members) => {
          void onStop(target, members)
            .then(() => setStopTarget(null))
            .catch(() => undefined);
        }}
        watch={readOnly ? null : stopTarget}
      />
    </Fragment>
  );
};

export const folderWatchDetailUrl = (watchId: string): string => {
  return `${foldersScreenUrl}&watch=${encodeURIComponent(watchId)}`;
};

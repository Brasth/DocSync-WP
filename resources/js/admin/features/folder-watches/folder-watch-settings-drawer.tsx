import * as Dialog from '@radix-ui/react-dialog';
import { Fragment, createElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { FolderWatchRecord } from '../../api';
import { getAdminConfig } from '../../config';
import { ChevronDownIcon } from '../sources/source-row-menu';
import type { FolderWatchEditDraft } from './folder-watch-edit-form';
import { formatBoardTime } from './folder-watch-format-time';
import { intervalLabel } from './folder-watch-labels';
import { PlayIcon } from './folder-watch-row-actions';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

/** Depth the folder walk follows; mirrors DriveFolderInventory::MAX_DEPTH. */
const SUBFOLDER_LEVELS = 3;

type Props = {
  busy: boolean;
  draft: FolderWatchEditDraft;
  open: boolean;
  postTypeLabel: string;
  readOnly: boolean;
  /** Message from the last failed save; the draft has already gone back to the saved value. */
  saveError: string;
  watch: FolderWatchRecord;
  onDraftChange: (draft: FolderWatchEditDraft) => void;
  /** The drawer has no trigger of its own, so the page says where focus goes when it closes. */
  onCloseAutoFocus?: (event: Event) => void;
  onOpenChange: (open: boolean) => void;
  onPause: () => void;
  onResume: () => void;
  onStopRequest: () => void;
};

const LockIcon = (): JSX.Element => (
  <svg aria-hidden="true" fill="none" height="14" stroke="#646970" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="14"><rect height="10" rx="2" width="14" x="5" y="11" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
);

const PauseLinesIcon = (): JSX.Element => (
  <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="14"><path d="M9 5v14M15 5v14" /></svg>
);

/** "Posts", "Pages", or the registered label for a custom post type. */
const postTypeName = (postType: string, label: string): string => {
  if (postType === 'post') {
    return __('Posts', TEXT_DOMAIN);
  }

  if (postType === 'page') {
    return __('Pages', TEXT_DOMAIN);
  }

  return label || postType;
};

/** The post type is chosen when the watch is created and cannot change afterwards. */
const fixedTypeNote = (postType: string): string => {
  if (postType === 'post') {
    return __('· fixed for this folder. Watch it again to make Pages.', TEXT_DOMAIN);
  }

  if (postType === 'page') {
    return __('· fixed for this folder. Watch it again to make Posts.', TEXT_DOMAIN);
  }

  return __('· fixed for this folder. Watch it again to make another type.', TEXT_DOMAIN);
};

type SectionProps = Omit<Props, 'open' | 'saveError' | 'onOpenChange'>;

/**
 * The drawer's sections, without the dialog around them: New Docs, Output,
 * Schedule, then Pause and Stop for the owner. Calls onDraftChange only for a
 * user edit; the parent saves it.
 */
export const FolderWatchSettingsSections = ({
  busy,
  draft,
  postTypeLabel,
  readOnly,
  watch,
  onDraftChange,
  onPause,
  onResume,
  onStopRequest
}: SectionProps): JSX.Element => {
  const config = getAdminConfig();
  // While a save is in flight the controls stay enabled, so keyboard focus is not thrown away; changes are ignored instead.
  const locked = busy || readOnly;
  const paused = watch.status === 'paused';
  const canChooseElementor = config.elementorAvailable && config.elementorSyncEnabled;
  const elementorLayout = canChooseElementor && draft.elementorSync;
  const presets = elementorLayout ? config.availableElementorLayoutPresets : config.availableLayoutPresets;
  const presetValue = elementorLayout ? draft.elementorPreset : draft.layoutPreset;
  const defaultPresetId = elementorLayout ? 'elementor_feature_block' : config.defaultLayoutPreset;
  const defaultPresetName = presets.find((preset) => preset.id === defaultPresetId)?.label || defaultPresetId;
  const siteOption = config.syncInterval && config.syncInterval !== 'site'
    ? sprintf(
      /* translators: %s: the site folder scan interval, such as Daily. */
      __('Use site default (%s)', TEXT_DOMAIN),
      intervalLabel(config.syncInterval)
    )
    : __('Use site default', TEXT_DOMAIN);
  const nextCheck = paused ? '' : formatBoardTime(watch.nextScanAt);
  const scheduleHint = nextCheck
    ? sprintf(
      /* translators: %s: time of the next folder scan. */
      __('Docs in this folder follow the same schedule. Next check %s.', TEXT_DOMAIN),
      nextCheck
    )
    : __('Docs in this folder follow the same schedule.', TEXT_DOMAIN);

  const change = (next: FolderWatchEditDraft) => {
    if (!locked) {
      onDraftChange(next);
    }
  };

  const statusOption = (value: 'draft' | 'publish', title: string, detail: string): JSX.Element => (
    <label className={draft.postStatus === value ? 'dsd-drawer__opt is-on' : 'dsd-drawer__opt'}>
      <input
        checked={draft.postStatus === value}
        aria-disabled={busy || undefined}
        disabled={readOnly}
        name="dsd-drawer-post-status"
        onChange={() => change({ ...draft, postStatus: value })}
        type="radio"
        value={value}
      />
      <span><b>{title}</b><span className="dsd-drawer__opt-detail">{detail}</span></span>
    </label>
  );

  const outputOption = (elementor: boolean, label: string): JSX.Element => (
    <button
      aria-checked={draft.elementorSync === elementor}
      aria-disabled={busy || undefined}
      className={draft.elementorSync === elementor ? 'is-on' : undefined}
      disabled={readOnly}
      onClick={() => change({ ...draft, elementorSync: elementor })}
      onKeyDown={(event) => {
        // A radio group moves with the arrow keys; the two options are each other's sibling.
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
          event.preventDefault();
          const other = event.currentTarget.nextElementSibling ?? event.currentTarget.previousElementSibling;

          if (other instanceof HTMLElement) {
            other.focus();
          }

          change({ ...draft, elementorSync: !elementor });
        }
      }}
      role="radio"
      tabIndex={draft.elementorSync === elementor ? 0 : -1}
      type="button"
    >
      {label}
    </button>
  );

  return (
    <Fragment>
      {readOnly ? (
        <p className="dsd-drawer__note">{__('Only the owner can change this folder. You can view its Docs.', TEXT_DOMAIN)}</p>
      ) : null}
      <div className="dsd-drawer__sec">
        <div className="dsd-drawer__sh">{__('New Docs', TEXT_DOMAIN)}</div>
        <div className="dsd-drawer__pair" role="radiogroup" aria-label={__('New Docs become', TEXT_DOMAIN)}>
          {statusOption('draft', __('Create drafts', TEXT_DOMAIN), __('You publish.', TEXT_DOMAIN))}
          {statusOption('publish', __('Publish right away', TEXT_DOMAIN), __('Re-syncs never change status.', TEXT_DOMAIN))}
        </div>
        <div className="dsd-drawer__fixed">
          <LockIcon />
          <span>
            <strong>{postTypeName(watch.postType, postTypeLabel)}</strong>
            {' '}
            <span className="dsd-drawer__hint">{fixedTypeNote(watch.postType)}</span>
          </span>
        </div>
        <label className="dsd-drawer__check">
          <input
            aria-disabled={busy || undefined}
            checked={draft.includeSubfolders}
            disabled={readOnly}
            onChange={(event) => change({ ...draft, includeSubfolders: event.currentTarget.checked })}
            type="checkbox"
          />
          <span>
            <strong>{__('Include subfolders', TEXT_DOMAIN)}</strong>
            {' '}
            <span className="dsd-drawer__hint">
              {sprintf(
                /* translators: %d: how many folder levels below the watched folder are scanned. */
                __('· up to %d levels', TEXT_DOMAIN),
                SUBFOLDER_LEVELS
              )}
            </span>
          </span>
        </label>
      </div>
      <div className="dsd-drawer__sec">
        <div className="dsd-drawer__sh">{__('Output', TEXT_DOMAIN)}</div>
        {canChooseElementor ? (
          <div aria-label={__('Output', TEXT_DOMAIN)} className="dsd-drawer__seg" role="radiogroup">
            {outputOption(false, __('WordPress Blocks', TEXT_DOMAIN))}
            {outputOption(true, __('Elementor layout', TEXT_DOMAIN))}
          </div>
        ) : null}
        <label>
          <span className="dsd-drawer__lbl">{__('Layout', TEXT_DOMAIN)}</span>
          <span className="dsd-drawer__sel">
            <select
              aria-disabled={busy || undefined}
              disabled={readOnly}
              onChange={(event) => change(elementorLayout
                ? { ...draft, elementorPreset: event.currentTarget.value }
                : { ...draft, layoutPreset: event.currentTarget.value })}
              value={presetValue}
            >
              <option value="">
                {sprintf(
                  /* translators: %s: site default layout preset name. */
                  __('Use site default (%s)', TEXT_DOMAIN),
                  defaultPresetName
                )}
              </option>
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.label}</option>
              ))}
            </select>
            <ChevronDownIcon size={14} width={2} />
          </span>
        </label>
      </div>
      <div className="dsd-drawer__sec">
        <div className="dsd-drawer__sh">{__('Schedule', TEXT_DOMAIN)}</div>
        <label>
          <span className="dsd-drawer__lbl">{__('Check for new Docs and re-sync', TEXT_DOMAIN)}</span>
          <span className="dsd-drawer__sel">
            <select
              aria-disabled={busy || undefined}
              disabled={readOnly}
              onChange={(event) => change({ ...draft, syncInterval: event.currentTarget.value })}
              value={draft.syncInterval}
            >
              <option value="site">{siteOption}</option>
              <option value="hourly">{intervalLabel('hourly')}</option>
              <option value="twicedaily">{intervalLabel('twicedaily')}</option>
              <option value="daily">{intervalLabel('daily')}</option>
              <option value="weekly">{intervalLabel('weekly')}</option>
              <option value="off">{intervalLabel('off')}</option>
            </select>
            <ChevronDownIcon size={14} width={2} />
          </span>
        </label>
        <span className="dsd-num dsd-drawer__hint">{scheduleHint}</span>
      </div>
      {!readOnly ? (
        <div className="dsd-drawer__sec">
          <div className="dsd-drawer__actions">
            {paused ? (
              <button className="dsd-drawer__btn dsd-drawer__btn--small" disabled={busy} onClick={onResume} type="button">
                <PlayIcon size={14} />
                {__('Resume scanning', TEXT_DOMAIN)}
              </button>
            ) : (
              <button className="dsd-drawer__btn dsd-drawer__btn--small" disabled={busy} onClick={onPause} type="button">
                <PauseLinesIcon />
                {__('Pause scanning', TEXT_DOMAIN)}
              </button>
            )}
            <button className="dsd-drawer__btn dsd-drawer__btn--small dsd-drawer__btn--danger" disabled={busy} onClick={onStopRequest} type="button">
              {__('Stop watching…', TEXT_DOMAIN)}
            </button>
          </div>
        </div>
      ) : null}
    </Fragment>
  );
};

/**
 * Folder settings as a right-side drawer. Every change saves at once through the
 * parent, so there is nothing pending to cancel: the footer only closes the drawer.
 */
export const FolderWatchSettingsDrawer = ({
  busy,
  draft,
  open,
  postTypeLabel,
  readOnly,
  saveError,
  watch,
  onCloseAutoFocus,
  onDraftChange,
  onOpenChange,
  onPause,
  onResume,
  onStopRequest
}: Props): JSX.Element => {
  return (
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Portal>
        {/* The panel sits inside the overlay so the overlay is the only viewport-fixed layer. */}
        <Dialog.Overlay className="dsd-drawer__overlay">
        <Dialog.Content aria-busy={busy} aria-describedby={undefined} className="docsync-wp-daily dsd-drawer" onCloseAutoFocus={onCloseAutoFocus}>
          <div className="dsd-drawer__head">
            <div>
              <Dialog.Title asChild><h2>{__('Folder settings', TEXT_DOMAIN)}</h2></Dialog.Title>
              <div className="dsd-drawer__sub">
                {/* One text node before the link, as the board draws it. */}
                {watch.webViewLink ? `${watch.folderName} · ` : watch.folderName}
                {watch.webViewLink ? (
                  <a href={watch.webViewLink} rel="noreferrer" target="_blank">{`${__('Open in Drive', TEXT_DOMAIN)} ↗`}</a>
                ) : null}
              </div>
            </div>
            <Dialog.Close asChild>
              <button aria-label={__('Close', TEXT_DOMAIN)} className="dsd-drawer__close" type="button">×</button>
            </Dialog.Close>
          </div>
          <div className="dsd-drawer__body">
            <FolderWatchSettingsSections
              busy={busy}
              draft={draft}
              onDraftChange={onDraftChange}
              onPause={onPause}
              onResume={onResume}
              onStopRequest={onStopRequest}
              postTypeLabel={postTypeLabel}
              readOnly={readOnly}
              watch={watch}
            />
          </div>
          {saveError ? (
            <p className="dsd-drawer__error" role="alert">
              {sprintf(
                /* translators: %s: error message from the failed save. */
                __('Not saved, and the setting was put back: %s', TEXT_DOMAIN),
                saveError
              )}
            </p>
          ) : null}
          <div className="dsd-drawer__foot">
            <span className="dsd-drawer__hint">{__('Applies from the next scan.', TEXT_DOMAIN)}</span>
            <Dialog.Close asChild>
              <button className="dsd-drawer__btn" type="button">{__('Close', TEXT_DOMAIN)}</button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

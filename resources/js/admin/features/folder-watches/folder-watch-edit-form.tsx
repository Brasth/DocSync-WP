import { createElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { getAdminConfig, type AvailableLayoutPreset } from '../../config';
import { ChevronDownIcon } from '../sources/source-row-menu';
import { intervalLabel, watchCreatesLabel } from './folder-watch-labels';

export type FolderWatchEditDraft = {
  syncInterval: string;
  postStatus: 'draft' | 'publish';
  includeSubfolders: boolean;
  layoutPreset: string;
  elementorSync: boolean;
  elementorPreset: string;
};

type Props = {
  busy: boolean;
  draft: FolderWatchEditDraft;
  postType: string;
  postTypeLabel?: string;
  readOnly: boolean;
  onChange: (draft: FolderWatchEditDraft) => void;
};

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

const presetLabel = (presets: AvailableLayoutPreset[], value: string, emptyLabel: string): string => {
  if (!value) {
    return emptyLabel;
  }

  return presets.find((preset) => preset.id === value)?.label || value;
};

/**
 * Inline property row from the folder board: Creates, Scans, Layout, Subfolders.
 * Calls onChange only for a user edit. The parent saves that change.
 */
export const FolderWatchEditForm = ({
  busy,
  draft,
  postType,
  postTypeLabel = '',
  readOnly,
  onChange
}: Props): JSX.Element => {
  const config = getAdminConfig();
  const locked = busy || readOnly;
  const canChooseElementor = config.elementorAvailable && config.elementorSyncEnabled;
  const elementorLayout = canChooseElementor && draft.elementorSync;
  const presets = elementorLayout ? config.availableElementorLayoutPresets : config.availableLayoutPresets;
  const presetValue = elementorLayout ? draft.elementorPreset : draft.layoutPreset;
  const defaultPresetId = elementorLayout ? 'elementor_feature_block' : config.defaultLayoutPreset;
  const defaultPresetName = presets.find((preset) => preset.id === defaultPresetId)?.label || defaultPresetId;
  const emptyLayoutLabel = sprintf(
    /* translators: %s: site default layout preset name. */
    __('Use site default (%s)', TEXT_DOMAIN),
    defaultPresetName
  );
  const siteOption = config.syncInterval && config.syncInterval !== 'site'
    ? sprintf(
      /* translators: %s: the site folder scan interval, such as Daily. */
      __('%s (site default)', TEXT_DOMAIN),
      intervalLabel(config.syncInterval)
    )
    : __('Use site default', TEXT_DOMAIN);
  const scheduleText = draft.syncInterval === 'site' ? siteOption : intervalLabel(draft.syncInterval);

  const change = (next: FolderWatchEditDraft) => {
    if (locked) {
      return;
    }

    onChange(next);
  };

  return (
    <div className="dsd-props">
      <label className="dsd-prop">
        <span>{__('Creates', TEXT_DOMAIN)}</span>
        {watchCreatesLabel(postType, draft.postStatus, postTypeLabel)}
        <select
          aria-label={__('New Docs become', TEXT_DOMAIN)}
          disabled={locked}
          onChange={(event) => change({ ...draft, postStatus: event.currentTarget.value === 'publish' ? 'publish' : 'draft' })}
          title={__('The post type stays as it was set for this watch.', TEXT_DOMAIN)}
          value={draft.postStatus === 'publish' ? 'publish' : 'draft'}
        >
          <option value="draft">{watchCreatesLabel(postType, 'draft', postTypeLabel)}</option>
          <option value="publish">{watchCreatesLabel(postType, 'publish', postTypeLabel)}</option>
        </select>
        <ChevronDownIcon />
      </label>
      <label className="dsd-prop">
        <span>{__('Scans', TEXT_DOMAIN)}</span>
        {scheduleText}
        <select
          aria-label={__('Scan schedule', TEXT_DOMAIN)}
          disabled={locked}
          onChange={(event) => change({ ...draft, syncInterval: event.currentTarget.value })}
          value={draft.syncInterval}
        >
          <option value="site">{siteOption}</option>
          <option value="off">{intervalLabel('off')}</option>
          <option value="hourly">{intervalLabel('hourly')}</option>
          <option value="twicedaily">{intervalLabel('twicedaily')}</option>
          <option value="daily">{intervalLabel('daily')}</option>
          <option value="weekly">{intervalLabel('weekly')}</option>
        </select>
        <ChevronDownIcon />
      </label>
      {canChooseElementor ? (
        <label className="dsd-prop">
          <span>{__('Output', TEXT_DOMAIN)}</span>
          {draft.elementorSync ? __('Elementor', TEXT_DOMAIN) : __('Blocks', TEXT_DOMAIN)}
          <select
            aria-label={__('Output', TEXT_DOMAIN)}
            disabled={locked}
            onChange={(event) => change({ ...draft, elementorSync: event.currentTarget.value === 'elementor' })}
            value={draft.elementorSync ? 'elementor' : 'blocks'}
          >
            <option value="blocks">{__('WordPress Blocks', TEXT_DOMAIN)}</option>
            <option value="elementor">{__('Elementor', TEXT_DOMAIN)}</option>
          </select>
          <ChevronDownIcon />
        </label>
      ) : null}
      <label className="dsd-prop">
        <span>{__('Layout', TEXT_DOMAIN)}</span>
        {presetLabel(presets, presetValue, emptyLayoutLabel)}
        <select
          aria-label={__('Layout', TEXT_DOMAIN)}
          disabled={locked}
          onChange={(event) => change(elementorLayout
            ? { ...draft, elementorPreset: event.currentTarget.value }
            : { ...draft, layoutPreset: event.currentTarget.value })}
          value={presetValue}
        >
          <option value="">{emptyLayoutLabel}</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>{preset.label}</option>
          ))}
        </select>
        <ChevronDownIcon />
      </label>
      <label className="dsd-prop dsd-prop--check">
        <input
          checked={draft.includeSubfolders}
          disabled={locked}
          onChange={(event) => change({ ...draft, includeSubfolders: event.currentTarget.checked })}
          type="checkbox"
        />
        {__('Subfolders', TEXT_DOMAIN)}
      </label>
    </div>
  );
};

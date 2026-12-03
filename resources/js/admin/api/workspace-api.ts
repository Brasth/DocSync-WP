import { request } from './client';
import { normalizeDisplayStatusCounts } from './types';
import type { WorkspaceCronHealth, WorkspaceFolderWatchSummary, WorkspaceResponse, WorkspaceSourceSummary } from './types';

const normalizeCount = (value: unknown): number => {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
};

const normalizeSourceSummary = (summary: WorkspaceSourceSummary | undefined): WorkspaceSourceSummary => ({
  total: normalizeCount(summary?.total),
  attention: normalizeCount(summary?.attention),
  syncing: normalizeCount(summary?.syncing),
  healthy: normalizeCount(summary?.healthy),
  activated: summary?.activated === true,
  truncated: summary?.truncated === true,
  synced: normalizeCount(summary?.synced),
  byStatus: normalizeDisplayStatusCounts(summary?.byStatus),
  mine: normalizeCount(summary?.mine),
  others: normalizeCount(summary?.others),
  capped: summary?.capped === true,
  mineLastSyncedAt: typeof summary?.mineLastSyncedAt === 'string' ? summary.mineLastSyncedAt : ''
});

const normalizeFolderWatchSummary = (
  summary: WorkspaceFolderWatchSummary | undefined
): WorkspaceFolderWatchSummary => ({
  importing: normalizeCount(summary?.importing),
  watching: normalizeCount(summary?.watching),
  attention: normalizeCount(summary?.attention),
  imported: normalizeCount(summary?.imported),
  truncated: summary?.truncated === true,
  watches: {
    total: normalizeCount(summary?.watches?.total),
    importing: normalizeCount(summary?.watches?.importing),
    watching: normalizeCount(summary?.watches?.watching),
    paused: normalizeCount(summary?.watches?.paused),
    error: normalizeCount(summary?.watches?.error)
  },
  documents: {
    imported: normalizeCount(summary?.documents?.imported),
    pending: normalizeCount(summary?.documents?.pending),
    failed: normalizeCount(summary?.documents?.failed),
    excluded: normalizeCount(summary?.documents?.excluded)
  }
});

const normalizeCronHealth = (health: WorkspaceCronHealth | undefined): WorkspaceCronHealth => ({
  wpCronDisabled: Boolean(health?.wpCronDisabled),
  lastRunAt: typeof health?.lastRunAt === 'string' ? health.lastRunAt : '',
  nextRunAt: typeof health?.nextRunAt === 'string' ? health.nextRunAt : '',
  stalled: health?.stalled === true
});

const normalizeWorkspaceResponse = (response: WorkspaceResponse): WorkspaceResponse => ({
  canManageSettings: response.canManageSettings === true,
  siteConnectionReady: response.siteConnectionReady === true,
  availablePostTypes: Array.isArray(response.availablePostTypes) ? response.availablePostTypes : [],
  enabledPostTypes: Array.isArray(response.enabledPostTypes)
    ? response.enabledPostTypes.filter((postType): postType is string => typeof postType === 'string')
    : [],
  creatablePostTypes: Array.isArray(response.creatablePostTypes)
    ? response.creatablePostTypes.filter((postType): postType is string => typeof postType === 'string')
    : [],
  defaultPostStatus: typeof response.defaultPostStatus === 'string' ? response.defaultPostStatus : 'draft',
  defaultExportFormat: typeof response.defaultExportFormat === 'string' ? response.defaultExportFormat : 'html_zip',
  defaultLayoutPreset: typeof response.defaultLayoutPreset === 'string' ? response.defaultLayoutPreset : 'plain_blocks',
  availableLayoutPresets: Array.isArray(response.availableLayoutPresets) ? response.availableLayoutPresets : [],
  elementorSyncEnabled: response.elementorSyncEnabled === true,
  elementorAvailable: response.elementorAvailable === true,
  availableElementorLayoutPresets: Array.isArray(response.availableElementorLayoutPresets)
    ? response.availableElementorLayoutPresets
    : [],
  sourceSummary: normalizeSourceSummary(response.sourceSummary),
  folderWatches: normalizeFolderWatchSummary(response.folderWatches),
  cronHealth: normalizeCronHealth(response.cronHealth)
});

export const getWorkspace = async (): Promise<WorkspaceResponse> => {
  const response = await request<WorkspaceResponse>('workspace');

  return normalizeWorkspaceResponse(response);
};

import { addQueryArgs } from '@wordpress/url';

import { request } from './client';
import type {
  FolderDocumentInventory,
  FolderInventoryQuery,
  FolderInventoryResponse,
  FolderSelectedAction,
  FolderSelectedActionResponse,
  FolderStopMembers,
  FolderStopResponse,
  FolderWatchRecord
} from './types';

export type CreateFolderWatchPayload = {
  folderId: string;
  driveId?: string;
  includeSubfolders?: boolean;
  confirmRoot?: boolean;
  postType: string;
  postStatus?: 'draft' | 'publish';
  syncInterval?: 'site' | 'off' | 'hourly' | 'twicedaily' | 'daily' | 'weekly';
  layoutPreset?: string;
  elementorSync?: boolean;
  elementorPreset?: string;
  excludeFileIds?: string[];
};

export type UpdateFolderWatchPayload = {
  syncInterval?: 'site' | 'off' | 'hourly' | 'twicedaily' | 'daily' | 'weekly';
  postStatus?: 'draft' | 'publish';
  layoutPreset?: string;
  elementorSync?: boolean;
  elementorPreset?: string;
  includeSubfolders?: boolean;
  excludedFileIds?: string[];
  excludedFolderIds?: string[];
};

export const listFolderDocuments = (
  folderId: string,
  filters: { driveId?: string; includeSubfolders?: boolean; watchId?: string } = {}
): Promise<FolderDocumentInventory> => {
  return request<FolderDocumentInventory>(addQueryArgs(`drive/folders/${encodeURIComponent(folderId)}/documents`, {
    drive_id: filters.driveId || undefined,
    include_subfolders: filters.includeSubfolders ? true : undefined,
    watch_id: filters.watchId || undefined
  }));
};

export const listFolderWatches = (): Promise<{ folders: FolderWatchRecord[] }> => {
  return request<{ folders: FolderWatchRecord[] }>('folders');
};

export const createFolderWatch = (payload: CreateFolderWatchPayload): Promise<FolderWatchRecord> => {
  return request<FolderWatchRecord>('folders', {
    method: 'POST',
    data: payload
  });
};

export const getFolderWatch = (watchId: string): Promise<FolderWatchRecord> => {
  return request<FolderWatchRecord>(`folders/${watchId}`);
};

export const updateFolderWatch = (watchId: string, payload: UpdateFolderWatchPayload): Promise<FolderWatchRecord> => {
  return request<FolderWatchRecord>(`folders/${watchId}`, {
    method: 'PATCH',
    data: payload
  });
};

export const scanFolderWatch = (watchId: string): Promise<FolderWatchRecord> => {
  return request<FolderWatchRecord>(`folders/${watchId}/scan`, {
    method: 'POST'
  });
};

export const pauseFolderWatch = (watchId: string): Promise<FolderWatchRecord> => {
  return request<FolderWatchRecord>(`folders/${watchId}/pause`, {
    method: 'POST'
  });
};

export const resumeFolderWatch = (watchId: string): Promise<FolderWatchRecord> => {
  return request<FolderWatchRecord>(`folders/${watchId}/resume`, {
    method: 'POST'
  });
};

export const retryFolderWatch = (watchId: string): Promise<FolderWatchRecord> => {
  return request<FolderWatchRecord>(`folders/${watchId}/retry`, {
    method: 'POST'
  });
};

export const deleteFolderWatch = (watchId: string): Promise<{ deleted: boolean }> => {
  return request<{ deleted: boolean }>(`folders/${watchId}`, {
    method: 'DELETE'
  });
};

/** Read-only, hierarchical, paged inventory with per-Doc state. Never triggers a sync. */
export const getFolderInventory = (
  watchId: string,
  query: FolderInventoryQuery = {}
): Promise<FolderInventoryResponse> => {
  return request<FolderInventoryResponse>(addQueryArgs(`folders/${watchId}/inventory`, {
    parent: query.parent || undefined,
    cursor: query.cursor || undefined,
    limit: query.limit,
    status: query.status || undefined
  }));
};

/**
 * Retry, sync, or exclude explicitly loaded file IDs (1 to 50). Only the watch
 * owner may call this; there is no select-all over unloaded rows.
 */
export const runFolderItemsAction = (
  watchId: string,
  action: FolderSelectedAction,
  selectedIds: string[]
): Promise<FolderSelectedActionResponse> => {
  return request<FolderSelectedActionResponse>(`folders/${watchId}/items/${action}`, {
    method: 'POST',
    data: { selectedIds }
  });
};

/** Stop watching and keep member posts syncing on their own, or stop them updating. Content is kept. */
export const stopFolderWatch = (watchId: string, members: FolderStopMembers): Promise<FolderStopResponse> => {
  return request<FolderStopResponse>(addQueryArgs(`folders/${watchId}`, { members }), {
    method: 'DELETE'
  });
};

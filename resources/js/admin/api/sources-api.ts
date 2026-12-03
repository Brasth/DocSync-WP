import { addQueryArgs } from '@wordpress/url';

import { request } from './client';
import type { ContentListQuery, ContentListResponse } from './journey-types';
import type { OwnershipScope, SourceContentResponse, SourceFilters, SourceRecord, SourcesResponse, SyncResult } from './types';

export type SyncMode = 'inline' | 'background';

type CreateSourcePayload = {
  fileId: string;
  target: { mode: 'existing'; postId: number } | { mode: 'new'; postType: string };
  exportFormat?: string;
  syncMode?: SyncMode;
  elementorSync?: boolean;
  layoutPreset?: string | null;
  elementorPreset?: string | null;
  transferOwnership?: boolean;
};

type UpdateSourcePayload = {
  elementorSync?: boolean;
  layoutPreset?: string | null;
  elementorPreset?: string | null;
  syncInterval?: string;
};

export const listSources = (filters: SourceFilters = {}): Promise<SourcesResponse> => {
  return request<SourcesResponse>(addQueryArgs('sources', {
    page: filters.page ?? 1,
    per_page: filters.perPage ?? 100,
    post_type: filters.postType || undefined,
    search: filters.search || undefined,
    status: filters.status || undefined,
    folder_watch_id: filters.folderWatchId || undefined,
    scope: filters.scope || undefined
  }));
};

/**
 * Mixed Google and one-time listing limited to one ownership scope.
 * Kind (content type), search, and sort behave exactly as in the unscoped listing.
 */
export const listContentInScope = (
  scope: OwnershipScope,
  query: Omit<ContentListQuery, 'scope'> = {}
): Promise<ContentListResponse> => {
  return request<ContentListResponse>(addQueryArgs('content', {
    scope,
    page: query.page,
    perPage: query.perPage,
    kind: query.kind,
    postType: query.postType || undefined,
    search: query.search || undefined,
    orderBy: query.orderBy,
    order: query.order,
    postId: query.postId
  }));
};

export const createSource = (payload: CreateSourcePayload): Promise<SyncResult> => {
  return request<SyncResult>('sources', {
    method: 'POST',
    data: payload
  });
};

export const updateSource = (postId: number, payload: UpdateSourcePayload): Promise<SourceRecord> => {
  return request<SourceRecord>(`sources/${postId}`, {
    method: 'POST',
    data: payload
  });
};

export const getSource = (postId: number): Promise<SourceRecord> => {
  return request<SourceRecord>(`sources/${postId}`);
};

export const getSourceContent = (postId: number): Promise<SourceContentResponse> => {
  return request<SourceContentResponse>(`sources/${postId}/content`);
};

export const syncSource = (postId: number, syncMode: SyncMode = 'background'): Promise<SyncResult> => {
  return request<SyncResult>(`sources/${postId}/sync`, {
    method: 'POST',
    data: { syncMode }
  });
};

export const syncAllSources = (): Promise<{ results: SyncResult[]; count: number; hasMore?: boolean }> => {
  return request<{ results: SyncResult[]; count: number; hasMore?: boolean }>('sources/sync-all', { method: 'POST' });
};

export const detachSource = (postId: number): Promise<{ postId: number; deleted: boolean }> => {
  return request<{ postId: number; deleted: boolean }>(`sources/${postId}`, { method: 'DELETE' });
};

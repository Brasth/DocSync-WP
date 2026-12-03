/**
 * Production Journey 3 Sources UI components via react-test-renderer.
 * Test-only adapters/data; no API/network mutation.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { createElement } from 'react';
import TestRenderer from 'react-test-renderer';

import type { SourceDisplayStatus, SourceRecord, WorkspaceSourceSummary } from '../resources/js/admin/api';
import type { FolderWatchRecord } from '../resources/js/admin/api/types';
import { SOURCE_DISPLAY_STATUSES } from '../resources/js/admin/api/types';
import type { FolderWatchEditDraft } from '../resources/js/admin/features/folder-watches/folder-watch-edit-form';
import { FolderWatchSettingsSections } from '../resources/js/admin/features/folder-watches/folder-watch-settings-drawer';
import { ContentKindSelect, FilterChip, SourceFilterBar, contentKindMenu } from '../resources/js/admin/features/sources/source-filter-bar';
import { SourceHealthSummary } from '../resources/js/admin/features/sources/source-health-summary';
import { SourceScopeFilter } from '../resources/js/admin/features/sources/source-scope-filter';
import { SourceToastStack } from '../resources/js/admin/features/sources/source-toast-stack';
import { SourceErrorBanner, SourcesContentTable, StatusPillView } from '../resources/js/admin/features/sources/sources-content-table';
import { SourcesEmptyCards } from '../resources/js/admin/features/sources/sources-empty-cards';
import { SourcesLoadingRows } from '../resources/js/admin/features/sources/sources-loading-rows';
import { SourcesReconnectBanner } from '../resources/js/admin/features/sources/sources-reconnect-banner';

const act = TestRenderer.act;
const RAW = 'SQLSTATE[HY000]: upstream stack TRACE secret-token-9f3a';

declare global {
  interface Window {
    __resetJourneyTimers?: () => void;
  }
}

type MockNode = {
  style: Record<string, string>;
  offsetWidth: number;
  parentElement: null;
  focused: boolean;
  role?: string;
  contains: (other: unknown) => boolean;
  focus: () => void;
  getBoundingClientRect: () => { left: number; top: number; right: number; bottom: number; width: number; height: number };
  querySelectorAll: (sel: string) => MockNode[];
  addEventListener: () => void;
  removeEventListener: () => void;
};

const menuItems: MockNode[] = [];

const summary = (overrides: Partial<WorkspaceSourceSummary> = {}): WorkspaceSourceSummary => ({
  total: 4, attention: 1, syncing: 1, healthy: 2, activated: true, truncated: false, synced: 2,
  byStatus: { Synced: 2, Syncing: 1, Changed: 0, Error: 1, Linked: 0, Paused: 0, Excluded: 0 },
  mine: 3, others: 1, capped: false, ...overrides
});

const source = (overrides: Partial<SourceRecord> = {}): SourceRecord => ({
  postId: 11, postType: 'post', postStatus: 'draft', postTitle: 'Alpha', editUrl: 'post.php?post=11&action=edit',
  googleFileId: 'gdoc-11', googleDocUrl: 'https://docs.google.com/document/d/gdoc-11/edit', googleTitle: 'Alpha Doc',
  googleModifiedTime: '2026-10-01T00:00:00Z', googleVersion: '1', lastHash: 'h', lastSyncedAt: '2026-10-01 00:00:00',
  syncOwnerUserId: 7, exportFormat: 'html', syncStatus: 'error', syncError: RAW, syncProgress: 0, syncStep: '',
  syncMessage: RAW, syncStartedAt: '', syncUpdatedAt: '', syncErrorCode: 'unknown', displayStatus: 'Error',
  reasonCode: 'unknown', ...overrides
});

function domNodeMock(element: { props?: Record<string, unknown>; type?: unknown }): MockNode {
  const props = element.props ?? {};
  const node: MockNode = {
    style: {}, offsetWidth: 230, parentElement: null, focused: false,
    role: typeof props.role === 'string' ? props.role : undefined,
    contains: (other) => other === node,
    focus() {
      node.focused = true;
      document.activeElement = node as unknown as Element;
    },
    getBoundingClientRect: () => ({ left: 40, top: 12, right: 140, bottom: 42, width: 100, height: 30 }),
    querySelectorAll: (sel) => (sel === '[role="menuitem"]' ? menuItems.slice() : []),
    addEventListener() {},
    removeEventListener() {}
  };
  if (props.role === 'menuitem') menuItems.push(node);
  return node;
}

function mount(element: ReturnType<typeof createElement>, onMock?: (el: { props?: Record<string, unknown>; type?: unknown }, node: MockNode) => void) {
  menuItems.length = 0;
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element, {
      createNodeMock(el) {
        const node = domNodeMock(el);
        onMock?.(el, node);
        return node;
      }
    });
  });
  return renderer;
}

afterEach(() => {
  menuItems.length = 0;
  window.__resetJourneyTimers?.();
  document.activeElement = null;
});

describe('SourceFilterBar', () => {
  const base = {
    summary: summary(), chip: 'all' as const, search: '', busy: false, phone: false, folderLabel: '',
    showSyncAll: false, onChip() {}, onKind() {}, onSearch() {}, onClearFolder() {}, onSyncAll() {}
  };

  it('google kind with showKind and kindMenu omits ContentKindSelect', () => {
    const renderer = mount(createElement(SourceFilterBar, { ...base, kind: 'google', showKind: true, kindMenu: contentKindMenu(() => {}) }));
    assert.equal(renderer.root.findAllByType(ContentKindSelect).length, 0);
    assert.equal(renderer.root.findAll((n) => n.type === 'select' && n.props?.['aria-label'] === 'Content type').length, 0);
    act(() => renderer.unmount());
  });

  it('mixed all and oneTime without kindMenu render Content type select', () => {
    for (const kind of ['all', 'oneTime'] as const) {
      const renderer = mount(createElement(SourceFilterBar, { ...base, kind, showKind: true, kindMenu: null }));
      assert.equal(renderer.root.findAllByType(ContentKindSelect).length, 1);
      assert.equal(renderer.root.findAll((n) => n.type === 'select' && n.props?.['aria-label'] === 'Content type').length, 1);
      act(() => renderer.unmount());
    }
  });

  it('chip menu selects each kind and Escape restores focus', () => {
    const picked: string[] = [];
    let triggerNode: MockNode | null = null;
    const menu = contentKindMenu((kind) => {
      picked.push(kind);
    });
    const renderer = mount(
      createElement(FilterChip, { label: 'All', on: true, onClick() {}, menu }),
      (el, node) => {
        if (el.type === 'button' && el.props?.['aria-haspopup'] === 'menu') triggerNode = node;
      }
    );
    const trigger = renderer.root.findByType('button');
    for (const key of ['all', 'google', 'oneTime']) {
      act(() => {
        trigger.props.onClick({ detail: 1 });
      });
      assert.equal(renderer.root.findByProps({ role: 'menu' }).props.className, 'dsd-menu');
      const label = menu.items.find((entry) => entry.key === key)?.label;
      const item = renderer.root.findAllByProps({ role: 'menuitem' }).find((node) => node.props.children === label);
      act(() => {
        item!.props.onClick();
      });
    }
    assert.deepEqual(picked, ['all', 'google', 'oneTime']);
    act(() => {
      trigger.props.onClick({ detail: 1 });
    });
    triggerNode!.focused = false;
    act(() => {
      renderer.root.findByProps({ role: 'menu' }).props.onKeyDown({ key: 'Escape', preventDefault() {} });
    });
    assert.equal(renderer.root.findAllByProps({ role: 'menu' }).length, 0);
    assert.equal(triggerNode!.focused, true);
    act(() => renderer.unmount());
  });
});

describe('SourceScopeFilter', () => {
  it('current chip keeps content menu; inactive chip changes ownership; menu restores kind', () => {
    const scopes: string[] = [];
    const kinds: string[] = [];
    const renderer = mount(createElement(SourceScopeFilter, {
      scope: 'mine', summary: summary(), contentMenu: contentKindMenu((kind) => {
        kinds.push(kind);
      }),
      onScope(scope) {
        scopes.push(scope);
      }
    }));
    const chips = renderer.root.findAllByType('button');
    assert.equal(chips[0].props['aria-haspopup'], 'menu');
    assert.equal(chips[1].props['aria-haspopup'], undefined);
    act(() => {
      chips[1].props.onClick();
    });
    assert.deepEqual(scopes, ['accessible']);
    act(() => {
      chips[0].props.onClick({ detail: 1 });
    });
    act(() => {
      renderer.root.findAllByProps({ role: 'menuitem' })[1].props.onClick();
    });
    assert.deepEqual(kinds, ['google']);
    act(() => renderer.unmount());
  });
});

describe('SourcesContentTable', () => {
  const context = {
    busy: false, folderNames: {}, postTypeLabels: { post: 'Post' }, waitingOwnerId: null,
    onSync() {}, onChangeDoc() {}, onDetach() {}
  };
  const rows = [{ kind: 'google' as const, postId: 11, importedFrom: null }];
  const map = new Map([[11, source({ displayStatus: 'Synced', syncStatus: 'synced', syncError: '' })]]);

  it('readOnly shows owner-note without sync or menu controls', () => {
    const renderer = mount(createElement(SourcesContentTable, { rows, sourceById: map, mode: 'readOnly', context }));
    assert.equal(renderer.root.findAllByProps({ className: 'dsd-owner-note' }).length, 1);
    assert.equal(renderer.root.findAllByProps({ 'aria-label': 'Sync now' }).length, 0);
    assert.equal(renderer.root.findAllByProps({ 'aria-label': 'More actions' }).length, 0);
    act(() => renderer.unmount());
  });

  it('mine and admin expose sync and menu actions', () => {
    for (const mode of ['mine', 'admin'] as const) {
      const renderer = mount(createElement(SourcesContentTable, { rows, sourceById: map, mode, context }));
      assert.equal(renderer.root.findAllByProps({ 'aria-label': 'Sync now' }).length, 1);
      assert.equal(renderer.root.findAllByProps({ 'aria-label': 'More actions' }).length, 1);
      if (mode === 'admin') assert.equal(renderer.root.findAllByProps({ 'aria-label': 'View activity' }).length, 1);
      act(() => renderer.unmount());
    }
  });

  it('StatusPillView covers all seven display statuses', () => {
    assert.equal(SOURCE_DISPLAY_STATUSES.length, 7);
    for (const status of SOURCE_DISPLAY_STATUSES) {
      const renderer = mount(createElement(StatusPillView, { status: status as SourceDisplayStatus }));
      assert.match(String(renderer.root.findByType('span').props.className), new RegExp(`dsd-pill--${status.toLowerCase()}`));
      act(() => renderer.unmount());
    }
  });

  it('SourceErrorBanner uses safe reason copy and never leaks raw upstream error', () => {
    const renderer = mount(createElement(SourceErrorBanner, {
      source: source({ syncError: RAW, syncMessage: RAW, reasonCode: 'unknown' }),
      phone: false, busy: false, postTypeLabel: 'Post', onRetry() {}
    }));
    const text = JSON.stringify(renderer.toJSON());
    assert.match(text, /the last sync failed/);
    assert.equal(text.includes(RAW), false);
    assert.equal(text.includes('secret-token'), false);
    act(() => renderer.unmount());
  });
});

describe('Sources rows while a sync is queued or running', () => {
  const calls: number[] = [];
  const context = {
    busy: false, folderNames: {}, postTypeLabels: { post: 'Post' }, waitingOwnerId: null,
    onSync(postId: number) { calls.push(postId); }, onChangeDoc() { calls.push(-1); }, onDetach() { calls.push(-2); }
  };
  const rows = [{ kind: 'google' as const, postId: 11, importedFrom: null }];
  const table = (record: SourceRecord, mode: 'admin' | 'readOnly' = 'admin') => mount(createElement(SourcesContentTable, {
    rows, sourceById: new Map([[11, record]]), mode, context
  }));
  const textOf = (renderer: TestRenderer.ReactTestRenderer): string => renderer.root.findAllByType('td')
    .map((cell) => cell.findAll((node) => typeof node.type === 'string').flatMap((node) => node.children.filter((child) => typeof child === 'string')).join(' '))
    .join(' | ');

  it('a running sync shows its percent and step message, and locks Sync now with a reason', () => {
    calls.length = 0;
    const renderer = table(source({
      displayStatus: 'Syncing', syncStatus: 'syncing', syncError: '', syncStep: 'exporting', syncProgress: 38.4, syncMessage: 'Exporting Google Doc.'
    }));
    const text = textOf(renderer);
    assert.match(text, /Syncing/);
    assert.match(text, /38%/);
    assert.match(text, /Exporting Google Doc\./);
    assert.equal(renderer.root.findAllByProps({ className: 'is-sync-rail' }).length, 1);
    const sync = renderer.root.findByProps({ 'aria-label': 'Sync now' });
    assert.equal(sync.props['aria-disabled'], 'true');
    assert.equal(sync.props.onClick, undefined);
    const tip = renderer.root.findByProps({ role: 'tooltip' });
    assert.equal(sync.props['aria-describedby'], tip.props.id);
    assert.match(String(tip.props.className), /screen-reader-text/);
    act(() => renderer.root.findByProps({ className: 'dsd-lock' }).props.onFocus());
    assert.equal(renderer.root.findByProps({ role: 'tooltip' }).props.className, 'dsd-tip');
    assert.match(textOf(renderer), /Locked while this sync runs/);
    act(() => renderer.unmount());
  });

  it('a queued sync is labelled Queued with no percent and no rail', () => {
    const renderer = table(source({
      displayStatus: 'Syncing', syncStatus: 'syncing', syncError: '', syncStep: 'queued', syncMessage: 'Sync queued.', lastSyncedAt: ''
    }));
    const text = textOf(renderer);
    assert.match(text, /Queued/);
    assert.match(text, /Waiting for WordPress to start it/);
    assert.equal(text.includes('%'), false);
    assert.equal(text.includes('Never'), false);
    assert.equal(renderer.root.findAllByProps({ className: 'is-sync-rail' }).length, 0);
    assert.equal(renderer.root.findByProps({ 'aria-label': 'Sync now' }).props['aria-disabled'], 'true');
    act(() => renderer.unmount());
  });

  it('the row menu keeps Change and Detach visible but locked while syncing', () => {
    calls.length = 0;
    const renderer = table(source({ displayStatus: 'Syncing', syncStatus: 'syncing', syncError: '', syncStep: 'exporting', syncMessage: '' }));
    act(() => renderer.root.findByProps({ 'aria-label': 'More actions' }).props.onClick());
    const locked = renderer.root.findAllByProps({ role: 'menuitem' }).filter((item) => item.props['aria-disabled'] === 'true');
    assert.equal(locked.length, 2);
    for (const item of locked) {
      assert.match(String(item.props.title), /Locked while this sync runs/);
      act(() => item.props.onClick());
    }
    assert.deepEqual(calls, []);
    act(() => renderer.unmount());
  });

  it('a changed row says when the Doc was edited and syncs from its link', () => {
    calls.length = 0;
    const renderer = table(source({
      displayStatus: 'Changed', syncStatus: 'synced', syncError: '', remoteModifiedTime: '2020-01-05T00:00:00Z'
    }));
    assert.match(textOf(renderer), /Doc edited Jan 5 · /);
    act(() => renderer.root.findByProps({ className: 'dsd-link' }).props.onClick());
    assert.deepEqual(calls, [11]);
    act(() => renderer.unmount());

    const readOnly = table(source({ displayStatus: 'Changed', syncStatus: 'synced', syncError: '' }), 'readOnly');
    assert.match(textOf(readOnly), /Doc edited since the last sync/);
    assert.equal(readOnly.root.findAllByProps({ className: 'dsd-link' }).length, 0);
    act(() => readOnly.unmount());
  });

  it('a failed row never shows its stored message in the status cell', () => {
    const renderer = table(source());
    assert.equal(JSON.stringify(renderer.toJSON()).includes(RAW), false);
    act(() => renderer.unmount());
  });
});

describe('SourceHealthSummary fourth count', () => {
  const labels = (renderer: TestRenderer.ReactTestRenderer): string[] => renderer.root.findAllByProps({ className: 'dsd-stat__label' })
    .map((node) => node.children.join(''));

  it('shows Changed only when nothing needs attention and a Doc has changed', () => {
    const quiet = mount(createElement(SourceHealthSummary, {
      summary: summary({ attention: 0, byStatus: { Synced: 2, Syncing: 1, Changed: 1, Error: 0, Linked: 0, Paused: 0, Excluded: 0 } })
    }));
    assert.deepEqual(labels(quiet), ['Linked Docs', 'Synced', 'Syncing', 'Changed']);
    act(() => quiet.unmount());

    const failing = mount(createElement(SourceHealthSummary, {
      summary: summary({ byStatus: { Synced: 2, Syncing: 1, Changed: 1, Error: 1, Linked: 0, Paused: 0, Excluded: 0 } })
    }));
    assert.deepEqual(labels(failing), ['Linked Docs', 'Synced', 'Syncing', 'Needs attention']);
    act(() => failing.unmount());
  });
});

describe('SourceToastStack', () => {
  it('renders nothing when empty, and each toast as a status with its link and a dismiss button', () => {
    const empty = mount(createElement(SourceToastStack, { toasts: [], onDismiss() {} }));
    assert.equal(empty.toJSON(), null);
    act(() => empty.unmount());

    const dismissed: string[] = [];
    const renderer = mount(createElement(SourceToastStack, {
      toasts: [
        { id: 'result-11', tone: 'success', title: 'Alpha synced', message: 'The post now matches the Doc.', link: { label: 'Edit post', href: 'post.php?post=11' } },
        { id: 'large-12', tone: 'info', title: 'Beta is large', message: 'It syncs in parts.' }
      ],
      onDismiss: (id: string) => dismissed.push(id)
    }));
    assert.equal(renderer.root.findByProps({ role: 'region' }).props['aria-label'], 'Notifications');
    assert.equal(renderer.root.findAllByProps({ role: 'status' }).length, 0);
    assert.equal(renderer.root.findAllByProps({ 'aria-label': 'Dismiss notification' }).length, 2);
    assert.equal(renderer.root.findAllByType('a').length, 1);
    act(() => renderer.root.findAllByProps({ 'aria-label': 'Dismiss notification' })[1].props.onClick());
    assert.deepEqual(dismissed, ['large-12']);
    act(() => renderer.unmount());
  });
});

describe('SourcesReconnectBanner', () => {
  it('unknown email fallback, capped count, no sign-out time when none is recorded', () => {
    const renderer = mount(createElement(SourcesReconnectBanner, {
      email: '', pausedCount: 12, capped: true, busy: false, onReconnect() {}
    }));
    const body = JSON.stringify(renderer.toJSON());
    assert.match(body, /your Google account/);
    assert.match(body, /12\+/);
    assert.match(body, /they'll catch up automatically/);
    assert.equal(/ on |\d:\d\d/.test(body), false);
    act(() => renderer.unmount());
  });

  it('shows the recorded sign-out time and the singular catch-up sentence', () => {
    const renderer = mount(createElement(SourcesReconnectBanner, {
      email: 'me@example.com', signedOutAt: '2020-10-10 03:12:00', pausedCount: 1, capped: false, busy: false, onReconnect() {}
    }));
    const body = JSON.stringify(renderer.toJSON());
    assert.match(body, /me@example\.com/);
    assert.match(body, / on /);
    assert.match(body, /Oct \d+, \d+:12/);
    assert.match(body, /it'll catch up automatically/);
    act(() => renderer.unmount());
  });
});

describe('SourcesLoadingRows', () => {
  it('marks aria-busy and renders skeleton blocks', () => {
    const renderer = mount(createElement(SourcesLoadingRows, { phone: false }));
    assert.ok(renderer.root.findByProps({ 'aria-busy': 'true' }));
    assert.ok(renderer.root.findAllByProps({ className: 'dsd-sk' }).length > 0);
    act(() => renderer.unmount());
  });
});

describe('SourcesEmptyCards', () => {
  it('disables upload with role message; invokes handler when allowed', () => {
    let uploads = 0;
    const props = {
      accountEmail: 'a@example.com', canAddContent: true, canLinkExisting: false, canManageSettings: false,
      onAddDoc() {}, onWatchFolder() {}, onUpload() {
        uploads += 1;
      }, onLinkExisting() {}
    };
    const disabled = mount(createElement(SourcesEmptyCards, { ...props, canUploadFiles: false }));
    assert.match(JSON.stringify(disabled.toJSON()), /Ask an administrator for upload access/);
    assert.equal(disabled.root.findAllByProps({ className: 'dsd-empty-card' })[2].props.disabled, true);
    act(() => disabled.unmount());
    const allowed = mount(createElement(SourcesEmptyCards, { ...props, accountEmail: '', canUploadFiles: true }));
    const card = allowed.root.findAllByProps({ className: 'dsd-empty-card' })[2];
    assert.equal(card.props.disabled, false);
    act(() => {
      card.props.onClick();
    });
    assert.equal(uploads, 1);
    act(() => allowed.unmount());
  });
});

describe('FolderWatchSettingsSections', () => {
  const settingsWatch = (overrides: Partial<FolderWatchRecord> = {}): FolderWatchRecord => ({
    id: 'watch-1', ownerUserId: 7, folderId: 'folder-1', driveId: '', folderName: 'Contoso', webViewLink: '',
    includeSubfolders: true, postType: 'post', postStatus: 'draft', syncInterval: 'site', layoutPreset: '',
    elementorSync: false, elementorPreset: '', status: 'watching', pendingCount: 0, importedCount: 0, totalCount: 0,
    overflow: false, failed: [], excludedFileIds: [], lastScanAt: '', nextScanAt: '2020-10-10T18:02:00Z', lastError: '',
    createdAt: '2020-10-01T00:00:00Z', ...overrides
  });
  const settingsDraft: FolderWatchEditDraft = {
    syncInterval: 'site', postStatus: 'draft', includeSubfolders: true, layoutPreset: '', elementorSync: false, elementorPreset: ''
  };
  const mountSections = (overrides: Record<string, unknown> = {}) => {
    const calls = { drafts: [] as FolderWatchEditDraft[], pause: 0, resume: 0, stop: 0 };
    const renderer = mount(createElement(FolderWatchSettingsSections, {
      busy: false, draft: settingsDraft, postTypeLabel: 'Post', readOnly: false, watch: settingsWatch(),
      onDraftChange: (draft: FolderWatchEditDraft) => { calls.drafts.push(draft); },
      onPause: () => { calls.pause += 1; }, onResume: () => { calls.resume += 1; }, onStopRequest: () => { calls.stop += 1; },
      ...overrides
    }));

    return { renderer, calls };
  };

  it('owner edits save one change at a time and the post type is fixed text', () => {
    const { renderer, calls } = mountSections();
    const body = JSON.stringify(renderer.toJSON());
    assert.match(body, /Posts/);
    assert.match(body, /fixed for this folder\. Watch it again to make Pages\./);
    assert.match(body, /up to 3 levels/);
    assert.match(body, /Next check [^.]*\d+:02/);
    // Elementor is not available on this site, so there is no output choice to make.
    assert.equal(renderer.root.findAll((node) => node.props.role === 'radio').length, 0);

    const publish = renderer.root.find((node) => node.type === 'input' && node.props.value === 'publish');
    act(() => publish.props.onChange());
    const subfolders = renderer.root.find((node) => node.type === 'input' && node.props.type === 'checkbox');
    act(() => subfolders.props.onChange({ currentTarget: { checked: false } }));
    const schedule = renderer.root.find((node) => node.type === 'select' && node.findAllByProps({ value: 'weekly' }).length > 0);
    act(() => schedule.props.onChange({ currentTarget: { value: 'weekly' } }));
    assert.deepEqual(calls.drafts.map((draft) => [draft.postStatus, draft.includeSubfolders, draft.syncInterval]), [
      ['publish', true, 'site'],
      ['draft', false, 'site'],
      ['draft', true, 'weekly']
    ]);

    const buttons = renderer.root.findAll((node) => node.type === 'button');
    assert.equal(buttons.length, 2);
    assert.match(body, /Pause scanning/);
    assert.match(body, /Stop watching/);
    act(() => buttons[0].props.onClick());
    act(() => buttons[1].props.onClick());
    assert.deepEqual([calls.pause, calls.resume, calls.stop], [1, 0, 1]);
    act(() => renderer.unmount());
  });

  it('a paused watch offers Resume and names no next check', () => {
    const { renderer, calls } = mountSections({ watch: settingsWatch({ status: 'paused' }) });
    const body = JSON.stringify(renderer.toJSON());
    assert.match(body, /Resume scanning/);
    assert.equal(/Next check|Pause scanning/.test(body), false);
    act(() => renderer.root.findAll((node) => node.type === 'button')[0].props.onClick());
    assert.deepEqual([calls.pause, calls.resume], [0, 1]);
    act(() => renderer.unmount());
  });

  it('read-only shows the owner note, locks every control and offers no pause or stop', () => {
    const { renderer, calls } = mountSections({ readOnly: true, watch: settingsWatch({ postType: 'page' }) });
    const body = JSON.stringify(renderer.toJSON());
    assert.match(body, /Only the owner can change this folder/);
    assert.match(body, /Watch it again to make Posts\./);
    assert.equal(renderer.root.findAll((node) => node.type === 'button').length, 0);
    const controls = renderer.root.findAll((node) => node.type === 'input' || node.type === 'select');
    assert.equal(controls.length, 5);
    assert.equal(controls.every((control) => control.props.disabled === true), true);
    act(() => renderer.root.find((node) => node.type === 'input' && node.props.value === 'publish').props.onChange());
    assert.equal(calls.drafts.length, 0);
    act(() => renderer.unmount());
  });
});

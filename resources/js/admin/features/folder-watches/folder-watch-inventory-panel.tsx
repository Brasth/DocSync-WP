import { Fragment, createElement, useMemo, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import type { FolderInventoryDocument, FolderInventoryNode, FolderSelectedActionResult, FolderWatchParent } from '../../api';
import { ChevronDownIcon, ChevronRightIcon, DotsIcon, RowMenu, type RowMenuItem, SearchIcon } from '../sources/source-row-menu';
import { StatusPillView } from '../sources/sources-content-table';
import { postStatusLabel, reasonLabel } from '../sources/source-status';
import { formatBoardDay } from './folder-watch-format-time';
import { FolderGlyph, folderTrail, orderedFolders } from './folder-watch-hierarchy';
import { FolderWatchSelectionBar } from './folder-watch-selection-bar';
import type { FolderWatchInventoryState, InventoryView } from './use-folder-watch-inventory';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type SortKey = 'modified' | 'name' | 'status';

const STATUS_RANK: Record<string, number> = { Error: 0, Changed: 1, Syncing: 2, Paused: 3, Linked: 4, Synced: 5, Excluded: 6 };

const viewLabel = (status: string): string => {
  if (status === 'Error') {
    return __('Needs attention', TEXT_DOMAIN);
  }

  return status === 'Changed' ? __('Changed since scan', TEXT_DOMAIN) : __('Excluded', TEXT_DOMAIN);
};

const DocTile = ({ doc, size }: { doc: FolderInventoryDocument; size: number }): JSX.Element => {
  const icon = size === 32 ? 16 : 15;
  const style = { width: `${size}px`, height: `${size}px` };

  if (doc.status === 'Error') {
    return (
      <span className="dsd-fi dsd-fi--error" style={style}>
        <svg aria-hidden="true" fill="none" height={icon} stroke="#b42318" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24" width={icon}><rect height="10" rx="2" width="14" x="5" y="11" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
      </span>
    );
  }

  const excluded = doc.status === 'Excluded';

  return (
    <span className={excluded ? 'dsd-fi dsd-fi--muted' : 'dsd-fi dsd-fi--doc'} style={style}>
      <svg aria-hidden="true" fill="none" height={icon} stroke={excluded ? '#8c8f94' : '#007c72'} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width={icon}>
        <path d="M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8z" /><path d={size === 32 ? 'M14 3v5h5M8 13h8' : 'M14 3v5h5M8 13h8M8 17h6'} />
      </svg>
    </span>
  );
};

const FolderTile = ({ size, muted = false }: { size: number; muted?: boolean }): JSX.Element => (
  <span className={muted ? 'dsd-fi dsd-fi--muted' : 'dsd-fi dsd-fi--folder'} style={{ width: `${size}px`, height: `${size}px` }}>
    <FolderGlyph color="#8c8f94" filled={!muted} size={size === 32 ? 16 : 15} />
  </span>
);

/** "3 posts": Docs under the folder that already have a WordPress post. */
const postsLabel = (node: FolderInventoryNode): string => {
  const count = node.postCount ?? 0;

  /* translators: %d: WordPress posts created from the folder's Docs. */
  return sprintf(_n('%d post', '%d posts', count, TEXT_DOMAIN), count);
};

const driveFolderUrl = (folderId: string): string => `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;

const outcomeText = (result: FolderSelectedActionResult | undefined, action: string | undefined): string => {
  if (!result) {
    return '';
  }

  if (result.outcome === 'ok') {
    return action === 'exclude' ? __('Excluded', TEXT_DOMAIN) : __('Queued', TEXT_DOMAIN);
  }

  /* translators: %s: reason the item was skipped. */
  return result.outcome === 'skipped' ? sprintf(__('Skipped: %s', TEXT_DOMAIN), reasonLabel(result.reasonCode)) : sprintf(
    /* translators: %s: reason the item failed. */
    __('Failed: %s', TEXT_DOMAIN),
    reasonLabel(result.reasonCode ?? (result.outcome === 'forbidden' ? 'not_owner' : result.outcome === 'notFound' ? 'not_found' : null))
  );
};

type Props = {
  inventory: FolderWatchInventoryState;
  readOnly: boolean;
  phone: boolean;
  busy: boolean;
  onInclude: (fileId: string) => void;
  /** Exclude or include a whole subfolder and every Doc under it. */
  onFolderExcluded: (folderId: string, excluded: boolean) => void;
  /** Drive folders above the watched folder, shown before it in the path. */
  parentPath?: FolderWatchParent[];
  /** When false, omit the bar so a parent frame can mount it outside the scroll child. */
  showSelectionBar?: boolean;
};

export const FolderWatchInventoryPanel = ({
  inventory,
  readOnly,
  phone,
  busy,
  onInclude,
  onFolderExcluded,
  parentPath = [],
  showSelectionBar = true
}: Props): JSX.Element => {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('modified');
  const { overview, view, documents } = inventory;
  const byStatus = overview.byStatus;
  const plus = overview.overflow ? '+' : '';
  const folderView = view?.kind === 'folder' ? view : null;
  const currentNode = folderView ? overview.folders.find((node) => node.id === folderView.folderId) ?? null : null;
  const childFolders: FolderInventoryNode[] = folderView ? orderedFolders(overview.folders).filter((node) => node.parentId === folderView.folderId && folderView.folderId !== '') : [];
  const lockActions = readOnly || inventory.acting || busy;
  // A folder excluded only through its parent is included by including that parent.
  const parentNode = currentNode?.parentId ? overview.folders.find((node) => node.id === currentNode.parentId) : undefined;
  const directlyExcluded = Boolean(currentNode?.excluded) && !parentNode?.excluded;
  // Rows inside an excluded folder are excluded through it, so they offer no include of their own.
  const canIncludeRows = !readOnly && !currentNode?.excluded;

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const filtered = documents.filter((doc) => !needle || doc.name.toLowerCase().includes(needle));

    return [...filtered].sort((left, right) => {
      if (sort === 'name') {
        return left.name.localeCompare(right.name);
      }

      if (sort === 'status') {
        return (STATUS_RANK[left.status] ?? 9) - (STATUS_RANK[right.status] ?? 9);
      }

      return (right.modifiedTime || '').localeCompare(left.modifiedTime || '');
    });
  }, [documents, search, sort]);

  const visibleFolders = childFolders.filter((node) => !search.trim() || node.name.toLowerCase().includes(search.trim().toLowerCase()));
  const selectable = readOnly ? [] : rows.filter((doc) => doc.selectable).map((doc) => doc.fileId);
  const allSelected = selectable.length > 0 && selectable.every((id) => inventory.selected.includes(id));
  const someSelected = selectable.some((id) => inventory.selected.includes(id));
  const viewTotal = view?.kind === 'status' ? byStatus?.[view.status] ?? 0 : currentNode?.documentCount ?? overview.loaded;
  const titleText = view?.kind === 'status' ? viewLabel(view.status) : currentNode?.name ?? '';
  const countText = view?.kind === 'status'
    /* translators: %s: Doc count. */
    ? sprintf(__('%s Docs', TEXT_DOMAIN), `${viewTotal}${plus}`)
    : sprintf(
      /* translators: 1: subfolder count, 2: Doc count. */
      __('%1$s folders · %2$s Docs', TEXT_DOMAIN),
      String(childFolders.length),
      `${viewTotal}${plus}`
    );

  const menuItems = (doc: FolderInventoryDocument): RowMenuItem[] => [
    ...(!readOnly && doc.status === 'Error' ? [{ kind: 'item' as const, key: 'retry', label: __('Retry', TEXT_DOMAIN), icon: null, onSelect: () => void inventory.runAction('retry', [doc.fileId]) }] : []),
    ...(!readOnly && doc.status !== 'Excluded' ? [{ kind: 'item' as const, key: 'sync', label: __('Sync now', TEXT_DOMAIN), icon: null, onSelect: () => void inventory.runAction('sync', [doc.fileId]) }] : []),
    ...(!readOnly && doc.status !== 'Excluded' ? [{ kind: 'item' as const, key: 'exclude', label: __('Exclude', TEXT_DOMAIN), icon: null, onSelect: () => void inventory.runAction('exclude', [doc.fileId]) }] : []),
    ...(!readOnly && doc.status === 'Excluded' && !doc.excludedByFolder ? [{ kind: 'item' as const, key: 'include', label: __('Include', TEXT_DOMAIN), icon: null, onSelect: () => onInclude(doc.fileId) }] : []),
    ...(doc.webViewLink ? [{ kind: 'item' as const, key: 'open', label: __('Open Google Doc', TEXT_DOMAIN), icon: null, href: doc.webViewLink, external: true }] : []),
    ...(doc.editUrl ? [{ kind: 'item' as const, key: 'edit', label: __('Edit post', TEXT_DOMAIN), icon: null, href: doc.editUrl }] : [])
  ];

  const postCell = (doc: FolderInventoryDocument): JSX.Element => {
    if (doc.postId && (doc.editUrl || doc.postLink)) {
      return (
        <Fragment>
          <a href={doc.editUrl || doc.postLink || undefined}>{doc.postTitle || __('Untitled post', TEXT_DOMAIN)}</a>
          {doc.postStatus ? ' ' : null}
          {doc.postStatus ? <span className="dsd-m">{`· ${postStatusLabel(doc.postStatus)}`}</span> : null}
        </Fragment>
      );
    }

    if (doc.status === 'Error') {
      return <span className="dsd-m dsd-tone-error">{`${__('Not created', TEXT_DOMAIN)} · ${reasonLabel(doc.reasonCode)}`}</span>;
    }

    return <span className="dsd-m">—</span>;
  };

  const resultLine = inventory.summary ? (
    <p className="dsd-inv__result dsd-num" role="status">
      {sprintf(
        /* translators: 1: succeeded, 2: skipped, 3: failed item counts. */
        __('%1$d done · %2$d skipped · %3$d failed', TEXT_DOMAIN),
        inventory.summary.counts.ok,
        inventory.summary.counts.skipped,
        inventory.summary.counts.failed + inventory.summary.counts.forbidden + inventory.summary.counts.notFound
      )}
    </p>
  ) : null;

  const pagingNote = (
    <Fragment>
      {inventory.nextCursor ? (
        <div className="dsd-load-more">
          <button className="dsd-btn" disabled={inventory.loadingMore} onClick={() => void inventory.loadMore()} type="button">
            {overview.overflow
              /* translators: %d: Docs shown so far. */
              ? sprintf(__('Load more Docs (%d shown)', TEXT_DOMAIN), documents.length)
              /* translators: 1: Docs shown, 2: Docs in this view. */
              : sprintf(__('Load more Docs (%1$d of %2$d shown)', TEXT_DOMAIN), documents.length, viewTotal)}
          </button>
        </div>
      ) : null}
      {overview.overflow ? (
        <p className="dsd-table-note">{__('This folder has more Docs than one scan lists. Counts cover the Docs listed so far.', TEXT_DOMAIN)}</p>
      ) : null}
    </Fragment>
  );

  const selectionBar = (
    <FolderWatchSelectionBar
      busy={inventory.acting}
      count={inventory.selected.length}
      onAction={(action) => void inventory.runAction(action)}
      onClear={inventory.clearSelection}
      phone={phone}
    />
  );

  if (phone) {
    const optionValue = (target: InventoryView | null): string => !target ? '' : target.kind === 'folder' ? `folder:${target.folderId}` : `status:${target.status}`;
    const rootNode = overview.folders.find((node) => node.parentId === null);

    return (
      <Fragment>
        <label className="dsd-showing">
          <span className="dsd-meta dsd-showing__label">{__('Showing', TEXT_DOMAIN)}</span>
          <span className="dsd-showing__field">
            <select
              aria-label={__('Folder or view', TEXT_DOMAIN)}
              onChange={(event) => {
                const [kind, value] = event.currentTarget.value.split(/:(.*)/s);
                inventory.openView(kind === 'status' ? { kind: 'status', status: value as 'Error' | 'Changed' | 'Excluded' } : { kind: 'folder', folderId: value });
              }}
              value={optionValue(view)}
            >
              {orderedFolders(overview.folders).filter((node) => !node.excluded).map((node) => (
                <option key={node.id} value={`folder:${node.id}`}>
                  {node.id === rootNode?.id
                    /* translators: 1: folder name, 2: Doc count. */
                    ? sprintf(__('%1$s · all %2$s Docs', TEXT_DOMAIN), node.name, `${overview.loaded}${plus}`)
                    : `${'  '.repeat(node.depth)}${node.name} (${node.totalDocumentCount})`}
                </option>
              ))}
              {(['Error', 'Changed', 'Excluded'] as const).map((status) => (
                <option key={status} value={`status:${status}`}>{`${viewLabel(status)} (${byStatus?.[status] ?? 0}${plus})`}</option>
              ))}
            </select>
            <ChevronDownIcon size={16} width={2} />
          </span>
        </label>
        {inventory.error ? <p className="dsd-inv__error" role="alert">{inventory.error}</p> : null}
        {resultLine}
        <section aria-busy={inventory.loading} className="dsd-card dsd-phone-inv">
          <div className="dsd-phone-inv__head dsd-num">{countText}</div>
          {visibleFolders.filter((node) => !node.excluded).map((node) => (
            <button className="dsd-pi-row dsd-pi-row--folder" key={node.id} onClick={() => inventory.openView({ kind: 'folder', folderId: node.id })} type="button">
              <FolderTile size={32} />
              <span className="dsd-pi-row__main">
                <strong className="dsd-truncate">{node.name}</strong>
                <span className="dsd-meta">
                  {node.syncedCount === node.totalDocumentCount
                    /* translators: %s: post count, such as "3 posts". */
                    ? sprintf(__('%s · all synced', TEXT_DOMAIN), postsLabel(node))
                    /* translators: 1: synced Docs, 2: Docs in the folder. */
                    : sprintf(__('%1$d of %2$d synced', TEXT_DOMAIN), node.syncedCount, node.totalDocumentCount)}
                </span>
              </span>
              <ChevronRightIcon />
            </button>
          ))}
          {rows.map((doc) => {
            const checked = inventory.selected.includes(doc.fileId);
            const meta = doc.status === 'Error'
              ? reasonLabel(doc.reasonCode).replace(/^./, (letter) => letter.toUpperCase())
              : [formatBoardDay(doc.modifiedTime), doc.status === 'Changed' ? __('edited', TEXT_DOMAIN) : doc.postStatus ? postStatusLabel(doc.postStatus) : ''].filter(Boolean).join(' · ');

            return (
              <div className={checked ? 'dsd-pi-row dsd-pi-row--doc is-selected' : 'dsd-pi-row dsd-pi-row--doc'} key={doc.fileId}>
                {!readOnly && doc.selectable ? (
                  <label className="dsd-pi-check">
                    <input
                      aria-label={sprintf(__('Select %s', TEXT_DOMAIN), doc.name)}
                      checked={checked}
                      disabled={lockActions}
                      onChange={() => inventory.toggle(doc.fileId)}
                      type="checkbox"
                    />
                  </label>
                ) : <span />}
                <DocTile doc={doc} size={32} />
                <span className="dsd-pi-row__main">
                  <strong className="dsd-truncate">{doc.name}</strong>
                  <span className="dsd-meta">{meta}</span>
                  {inventory.outcomes[doc.fileId] ? <span className="dsd-outcome">{outcomeText(inventory.outcomes[doc.fileId], inventory.summary?.action)}</span> : null}
                </span>
                <StatusPillView status={doc.status} />
              </div>
            );
          })}
          {!inventory.loading && rows.length === 0 && visibleFolders.length === 0 ? (
            <p className="dsd-table-note">{inventory.error ? '' : __('No Docs here.', TEXT_DOMAIN)}</p>
          ) : null}
          {pagingNote}
        </section>
        {showSelectionBar ? selectionBar : null}
      </Fragment>
    );
  }

  const trail = folderView ? folderTrail(overview.folders, folderView.folderId) : [];

  return (
    <div className="dsd-inv">
      <div className="dsd-inv__bar">
        <nav aria-label={__('Path', TEXT_DOMAIN)} className="dsd-path">
          {view?.kind === 'status' ? null : parentPath.map((parent) => (
            <Fragment key={parent.id}>
              <a className="dsd-path__link" href={driveFolderUrl(parent.id)} rel="noreferrer" target="_blank">{parent.name}</a>
              <span aria-hidden="true" className="dsd-path__sep">/</span>
            </Fragment>
          ))}
          {view?.kind === 'status' ? <span className="dsd-path__current">{titleText}</span> : trail.map((node, index) => (
            <Fragment key={node.id}>
              {index > 0 ? <span aria-hidden="true" className="dsd-path__sep">/</span> : null}
              {index < trail.length - 1 ? (
                <button className="dsd-path__link" onClick={() => inventory.openView({ kind: 'folder', folderId: node.id })} type="button">{node.name}</button>
              ) : <span className="dsd-path__current">{node.name}</span>}
            </Fragment>
          ))}
          <span className="dsd-num dsd-path__count">{countText}</span>
        </nav>
        <div className="dsd-inv__tools">
          {!readOnly && currentNode && currentNode.parentId !== null && (currentNode.excluded ? directlyExcluded : true) ? (
            <button className="dsd-btn" disabled={lockActions} onClick={() => onFolderExcluded(currentNode.id, !currentNode.excluded)} type="button">
              {currentNode.excluded ? __('Include folder', TEXT_DOMAIN) : __('Exclude folder', TEXT_DOMAIN)}
            </button>
          ) : null}
          <span className="dsd-search dsd-search--small">
            <SearchIcon size={14} />
            <input
              aria-label={__('Search in this folder', TEXT_DOMAIN)}
              className="dsd-input"
              onChange={(event) => setSearch(event.currentTarget.value)}
              /* translators: %s: folder or view name. */
              placeholder={sprintf(__('Search in %s', TEXT_DOMAIN), titleText)}
              type="search"
              value={search}
            />
          </span>
          <label className="dsd-prop">
            <span>{__('Sort', TEXT_DOMAIN)}</span>
            {sort === 'name' ? __('Name', TEXT_DOMAIN) : sort === 'status' ? __('Status', TEXT_DOMAIN) : __('Modified', TEXT_DOMAIN)}
            <select aria-label={__('Sort', TEXT_DOMAIN)} onChange={(event) => setSort(event.currentTarget.value as SortKey)} value={sort}>
              <option value="modified">{__('Modified', TEXT_DOMAIN)}</option>
              <option value="name">{__('Name', TEXT_DOMAIN)}</option>
              <option value="status">{__('Status', TEXT_DOMAIN)}</option>
            </select>
            <ChevronDownIcon />
          </label>
        </div>
      </div>
      {inventory.error ? <p className="dsd-inv__error" role="alert">{inventory.error}</p> : null}
      {resultLine}
      <table aria-busy={inventory.loading} className="dsd-ex">
        <thead>
          <tr>
            <th style={{ width: '20px' }}>
              {selectable.length > 0 ? (
                <input
                  aria-label={__('Select all loaded Docs', TEXT_DOMAIN)}
                  checked={allSelected}
                  disabled={lockActions}
                  onChange={() => inventory.setLoadedSelection(allSelected ? [] : selectable)}
                  ref={(element) => {
                    if (element) {
                      element.indeterminate = someSelected && !allSelected;
                    }
                  }}
                  type="checkbox"
                />
              ) : null}
            </th>
            <th>{__('Name', TEXT_DOMAIN)}</th>
            <th className="dsd-ex__modified">{__('Modified', TEXT_DOMAIN)}</th>
            <th className="dsd-ex__post">{__('WordPress post', TEXT_DOMAIN)}</th>
            <th className="dsd-ex__sync">{__('Sync', TEXT_DOMAIN)}</th>
            <th className="dsd-ex__actions"><span className="screen-reader-text">{__('Actions', TEXT_DOMAIN)}</span></th>
          </tr>
        </thead>
        <tbody>
          {visibleFolders.map((node) => (
            <tr className={node.excluded ? 'is-muted' : undefined} key={node.id}>
              <td />
              <td>
                <button className="dsd-nm" onClick={() => inventory.openView({ kind: 'folder', folderId: node.id })} type="button">
                  <FolderTile muted={node.excluded} size={28} /><span className="dsd-truncate">{node.name}</span>
                </button>
              </td>
              <td className="dsd-m dsd-num">{formatBoardDay(node.modifiedTime ?? undefined) || '—'}</td>
              <td className="dsd-m">{node.excluded ? '—' : postsLabel(node)}</td>
              {node.excluded ? (
                <td className="dsd-m">
                  {`${__('Excluded', TEXT_DOMAIN)}${canIncludeRows ? ' · ' : ''}`}
                  {!canIncludeRows ? null : (
                    // An inline link in the cell's own text run, as the board draws it.
                    <a
                      aria-disabled={lockActions || undefined}
                      href="#include-folder"
                      onClick={(event) => {
                        event.preventDefault();

                        if (!lockActions) {
                          onFolderExcluded(node.id, false);
                        }
                      }}
                      onKeyDown={(event) => {
                        if (event.key === ' ' && !lockActions) {
                          event.preventDefault();
                          onFolderExcluded(node.id, false);
                        }
                      }}
                      role="button"
                    >
                      {__('include', TEXT_DOMAIN)}
                    </a>
                  )}
                </td>
              ) : (
                <td className="dsd-m dsd-num">
                  {/* translators: 1: synced Docs, 2: Docs in the folder. */}
                  {sprintf(__('%1$d of %2$d synced', TEXT_DOMAIN), node.syncedCount, node.totalDocumentCount)}
                </td>
              )}
              <td><ChevronRightIcon color={node.excluded ? '#a7aaad' : '#646970'} size={14} /></td>
            </tr>
          ))}
          {rows.map((doc) => {
            const checked = inventory.selected.includes(doc.fileId);
            const excluded = doc.status === 'Excluded';
            const className = [checked ? 'sel' : '', excluded ? 'is-muted' : ''].filter(Boolean).join(' ');

            return (
              <tr className={className || undefined} key={doc.fileId}>
                <td>
                  {!readOnly && doc.selectable ? (
                    <input
                      aria-label={sprintf(__('Select %s', TEXT_DOMAIN), doc.name)}
                      checked={checked}
                      disabled={lockActions}
                      onChange={() => inventory.toggle(doc.fileId)}
                      type="checkbox"
                    />
                  ) : null}
                </td>
                <td>
                  <a className="dsd-nm" href={doc.webViewLink || undefined} rel="noreferrer" target="_blank">
                    <DocTile doc={doc} size={28} /><span className="dsd-truncate">{doc.name}</span>
                  </a>
                </td>
                <td className="dsd-m dsd-num">
                  {`${formatBoardDay(doc.modifiedTime) || '—'}${doc.status === 'Changed' ? ' ' : ''}`}
                  {doc.status === 'Changed' ? <span className="dsd-edited">{`· ${__('edited', TEXT_DOMAIN)}`}</span> : null}
                </td>
                <td className="dsd-post-cell">{postCell(doc)}</td>
                <td>
                  <StatusPillView status={doc.status} />
                  {inventory.outcomes[doc.fileId] ? <div className="dsd-outcome">{outcomeText(inventory.outcomes[doc.fileId], inventory.summary?.action)}</div> : null}
                </td>
                <td className="dsd-cell-actions">
                  {menuItems(doc).length > 0 ? (
                    <RowMenu
                      disabled={lockActions && !readOnly}
                      iconSize={14}
                      items={menuItems(doc)}
                      /* translators: %s: Google Doc name. */
                      label={sprintf(__('%s actions', TEXT_DOMAIN), doc.name)}
                      triggerContent={<DotsIcon size={14} />}
                    />
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!inventory.loading && rows.length === 0 && visibleFolders.length === 0 ? (
        <p className="dsd-table-note">{inventory.error ? '' : __('No Docs here.', TEXT_DOMAIN)}</p>
      ) : null}
      {pagingNote}
      {showSelectionBar ? selectionBar : null}
    </div>
  );
};

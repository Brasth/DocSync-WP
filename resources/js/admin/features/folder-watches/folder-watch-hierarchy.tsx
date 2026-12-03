import { createElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { DisplayStatusCounts, FolderInventoryNode } from '../../api';
import type { InventoryView } from './use-folder-watch-inventory';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

export const FolderGlyph = ({ filled, size = 14, color = '#50575e' }: { filled: boolean; size?: number; color?: string }): JSX.Element => (
  filled ? (
    <svg aria-hidden="true" fill="currentColor" height={size} viewBox="0 0 24 24" width={size}><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>
  ) : (
    <svg aria-hidden="true" fill="none" height={size} stroke={color} strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width={size}><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>
  )
);

const iconStroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Ancestors first, the given folder last. */
export const folderTrail = (folders: FolderInventoryNode[], folderId: string): FolderInventoryNode[] => {
  const byId = new Map(folders.map((node) => [node.id, node]));
  const trail: FolderInventoryNode[] = [];
  let current = byId.get(folderId);

  while (current && trail.length <= 4) {
    trail.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return trail;
};

/** Depth-first order so children sit under their parent. */
export const orderedFolders = (folders: FolderInventoryNode[]): FolderInventoryNode[] => {
  const ordered: FolderInventoryNode[] = [];
  const visit = (parentId: string | null) => {
    folders.filter((node) => node.parentId === parentId).forEach((node) => {
      ordered.push(node);
      visit(node.id);
    });
  };

  visit(null);

  return ordered.length === folders.length ? ordered : folders;
};

type Props = {
  folders: FolderInventoryNode[];
  counts: DisplayStatusCounts | null;
  loaded: number;
  capped: boolean;
  view: InventoryView | null;
  onView: (view: InventoryView) => void;
};

/**
 * Left tree of the folder board: walked folders with their loaded Doc counts, then the
 * status views. Every number is a count of loaded Docs; "+" marks a capped Drive walk.
 */
export const FolderWatchHierarchy = ({ folders, counts, loaded, capped, view, onView }: Props): JSX.Element => {
  const plus = capped ? '+' : '';
  const syncing = loaded - (counts?.Excluded ?? 0);
  const isFolder = (id: string) => view?.kind === 'folder' && view.folderId === id;
  const isStatus = (status: string) => view?.kind === 'status' && view.status === status;
  const viewLink = (status: 'Error' | 'Changed' | 'Excluded', label: string, icon: JSX.Element, tone: string) => (
    <button
      aria-current={isStatus(status) ? 'true' : undefined}
      className={`dsd-tr ${tone}${isStatus(status) ? ' is-on' : ''}`}
      onClick={() => onView({ kind: 'status', status })}
      type="button"
    >
      {icon}{label}<span className="dsd-num dsd-cnt">{`${counts?.[status] ?? 0}${plus}`}</span>
    </button>
  );

  return (
    <nav aria-label={__('Folder tree', TEXT_DOMAIN)} className="dsd-tree">
      <div className="dsd-sh dsd-sh--row">
        {__('Folders', TEXT_DOMAIN)}
        <span className="dsd-num dsd-sh__count">
          {sprintf(
            /* translators: 1: Docs that sync, 2: all loaded Docs. */
            __('%1$s of %2$s sync', TEXT_DOMAIN),
            `${syncing}${plus}`,
            `${loaded}${plus}`
          )}
        </span>
      </div>
      {orderedFolders(folders).map((node) => (
        <button
          aria-current={isFolder(node.id) ? 'true' : undefined}
          className={`dsd-tr${isFolder(node.id) ? ' is-on' : ''}${node.excluded ? ' is-excluded' : ''}`}
          key={node.id}
          onClick={() => onView({ kind: 'folder', folderId: node.id })}
          style={{ paddingLeft: `${10 + node.depth * 18}px` }}
          type="button"
        >
          <FolderGlyph color={node.excluded ? '#8c8f94' : undefined} filled={node.depth === 0} />
          <span className="dsd-tr__name">{node.name}</span>
          {node.excluded
            ? <span className="dsd-cnt">{__('excluded', TEXT_DOMAIN)}</span>
            : <span className="dsd-num dsd-cnt">{node.totalDocumentCount}</span>}
        </button>
      ))}
      <div className="dsd-sh dsd-sh--views">{__('Views', TEXT_DOMAIN)}</div>
      {viewLink('Error', __('Needs attention', TEXT_DOMAIN), (
        <svg aria-hidden="true" height="14" viewBox="0 0 24 24" width="14" {...iconStroke}><path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></svg>
      ), 'dsd-tr--attention')}
      {viewLink('Changed', __('Changed since scan', TEXT_DOMAIN), (
        <svg aria-hidden="true" fill="none" height="14" stroke="#50575e" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="14"><path d="M12 6v6l4 2" /><circle cx="12" cy="12" r="9" /></svg>
      ), '')}
      {viewLink('Excluded', __('Excluded', TEXT_DOMAIN), (
        <svg aria-hidden="true" height="14" viewBox="0 0 24 24" width="14" {...iconStroke}><path d="M17.9 17.9A10 10 0 016.1 6.1M9.9 4.2A10 10 0 0119.8 14.1M1 1l22 22" /></svg>
      ), 'dsd-tr--excluded')}
    </nav>
  );
};

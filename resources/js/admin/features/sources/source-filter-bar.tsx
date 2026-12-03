import { Fragment, createElement, useEffect, useLayoutEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import type { KeyboardEvent, ReactNode } from 'react';

import type { WorkspaceSourceSummary } from '../../api';
import type { ContentKind } from '../../api/journey-types';
import type { SourceChip } from '../../app/use-sources-app';
import { ChevronDownIcon, SearchIcon } from './source-row-menu';
import { formatCount } from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';
const SEARCH_DELAY = 350;

export type FilterChipMenuItem = {
  key: string;
  label: string;
  onSelect: () => void;
};

/** Closed list opened from an existing chip. `label` is the menu's accessible name. */
export type FilterChipMenu = {
  label: string;
  currentKey?: string;
  items: FilterChipMenuItem[];
};

type ChipProps = {
  label: string;
  count?: string | null;
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
  /** When set, this chip keeps its label, count, and chip style and opens the menu. */
  menu?: FilterChipMenu | null;
};

const placeChipMenu = (trigger: HTMLButtonElement, menu: HTMLDivElement) => {
  const rect = trigger.getBoundingClientRect();
  const width = menu.offsetWidth || 230;
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));

  menu.style.position = 'fixed';
  menu.style.top = `${Math.round(rect.bottom + 4)}px`;
  menu.style.left = `${Math.round(left)}px`;
  menu.style.right = 'auto';
  menu.style.zIndex = '30';
};

/** Window scroll plus overflow ancestors (the phone chip row) so the menu stays on the chip. */
const scrollTargets = (node: HTMLElement): EventTarget[] => {
  const targets: EventTarget[] = [window];
  let parent = node.parentElement;

  while (parent) {
    const style = window.getComputedStyle(parent);
    const overflow = `${style.overflow}${style.overflowX}${style.overflowY}`;

    if (overflow.includes('auto') || overflow.includes('scroll')) {
      targets.push(parent);
    }

    parent = parent.parentElement;
  }

  return targets;
};

const menuItems = (menu: HTMLDivElement | null): HTMLElement[] => Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

export const FilterChip = ({ label, count = null, on, disabled = false, onClick, menu = null }: ChipProps): JSX.Element => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  // Enter activates the button on keydown, before keyup. Focusing a menu item in that gap would select it.
  const deferFocus = useRef(false);
  const menuState = useRef(menu);
  const hasMenu = Boolean(menu);

  menuState.current = menu;

  const close = (restoreFocus: boolean) => {
    setOpen(false);

    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  useEffect(() => {
    if (!hasMenu) {
      setOpen(false);
    }
  }, [hasMenu]);

  useLayoutEffect(() => {
    if (!open || !menuState.current) {
      return undefined;
    }

    const trigger = triggerRef.current;
    const popup = menuRef.current;

    if (!trigger || !popup) {
      return undefined;
    }

    const place = () => placeChipMenu(trigger, popup);
    const focusFirst = () => menuItems(popup)[0]?.focus();

    place();

    if (deferFocus.current) {
      document.addEventListener('keyup', focusFirst, { once: true });
    } else {
      focusFirst();
    }

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;

      if (!popup.contains(target) && !trigger.contains(target)) {
        setOpen(false);
      }
    };

    const scrolls = scrollTargets(trigger);

    window.addEventListener('resize', place);
    scrolls.forEach((target) => target.addEventListener('scroll', place));
    document.addEventListener('mousedown', onPointerDown);

    return () => {
      document.removeEventListener('keyup', focusFirst);
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', place);
      scrolls.forEach((target) => target.removeEventListener('scroll', place));
    };
  }, [open]);

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!menu || disabled) {
      return;
    }

    if (event.key === 'Enter') {
      deferFocus.current = true;
    } else if (event.key === ' ') {
      deferFocus.current = false;
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();

      if (open) {
        menuItems(menuRef.current)[0]?.focus();
        return;
      }

      deferFocus.current = false;
      setOpen(true);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      close(true);
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = menuItems(menuRef.current);
    const index = list.indexOf(document.activeElement as HTMLElement);

    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      list[(index + step + list.length) % list.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      (event.key === 'Home' ? list[0] : list[list.length - 1])?.focus();
    }
  };

  const button = (
    <button
      aria-expanded={menu ? open : undefined}
      aria-haspopup={menu ? 'menu' : undefined}
      aria-pressed={on}
      className={on ? 'dsd-chip is-on' : 'dsd-chip'}
      disabled={disabled}
      onClick={(event) => {
        if (!menu) {
          onClick();
          return;
        }

        if (event.detail > 0) {
          deferFocus.current = false;
        }

        setOpen((current) => !current);
      }}
      onKeyDown={menu ? onTriggerKeyDown : undefined}
      ref={triggerRef}
      type="button"
    >
      {label}{count !== null ? <span className="dsd-num dsd-chip__count">{count}</span> : null}
    </button>
  );

  if (!menu) {
    return button;
  }

  return (
    <Fragment>
      {button}
      {open ? (
        <div
          aria-label={menu.label}
          className="dsd-menu"
          onKeyDown={onMenuKeyDown}
          ref={menuRef}
          role="menu"
          style={{ position: 'fixed', right: 'auto', zIndex: 30 }}
        >
          {menu.items.map((item) => (
            <button
              aria-current={menu.currentKey === item.key ? 'true' : undefined}
              className="dsd-mi"
              key={item.key}
              onClick={() => {
                const trigger = triggerRef.current;
                close(false);
                item.onSelect();
                trigger?.focus();
              }}
              role="menuitem"
              tabIndex={-1}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </Fragment>
  );
};

type SearchProps = {
  value: string;
  disabled?: boolean;
  placeholder: string;
  label: string;
  onSearch: (value: string) => void;
};

/** Search applies after a short pause or on Enter; the visible field is the board's 240px input. */
export const SourceSearch = ({ value, disabled = false, placeholder, label, onSearch }: SearchProps): JSX.Element => {
  const [draft, setDraft] = useState(value);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const commit = (next: string) => {
    window.clearTimeout(timer.current);

    if (next.trim() !== value) {
      onSearch(next.trim());
    }
  };

  return (
    <span className="dsd-search">
      <SearchIcon />
      <input
        aria-label={label}
        className="dsd-input"
        disabled={disabled}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setDraft(next);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => commit(next), SEARCH_DELAY);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commit(event.currentTarget.value);
          }
        }}
        placeholder={placeholder}
        type="search"
        value={draft}
      />
    </span>
  );
};

const kindOptions: { value: ContentKind; label: string }[] = [
  { value: 'all', label: __('All content', TEXT_DOMAIN) },
  { value: 'google', label: __('Synced Google Docs', TEXT_DOMAIN) },
  { value: 'oneTime', label: __('One-time imports', TEXT_DOMAIN) }
];

/** Same three choices as the select. Callers pass the real filter change. */
export const contentKindMenu = (onKind: (kind: ContentKind) => void): FilterChipMenu => ({
  label: __('Content type', TEXT_DOMAIN),
  currentKey: 'google',
  items: kindOptions.map((option) => ({
    key: option.value,
    label: option.label,
    onSelect: () => onKind(option.value)
  }))
});

type KindProps = {
  kind: ContentKind;
  locked: boolean;
  disabled: boolean;
  onKind: (kind: ContentKind) => void;
};

/** Standalone content type for mixed and one-time views. Google-only views use the chip menu instead. */
export const ContentKindSelect = ({ kind, locked, disabled, onKind }: KindProps): JSX.Element => (
  <span className="dsd-chip-select">
    <select
      aria-label={__('Content type', TEXT_DOMAIN)}
      disabled={disabled || locked}
      onChange={(event) => onKind(event.currentTarget.value as ContentKind)}
      value={locked ? 'google' : kind}
    >
      {kindOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <ChevronDownIcon />
  </span>
);

type Props = {
  summary: WorkspaceSourceSummary;
  chip: SourceChip | null;
  kind: ContentKind;
  showKind: boolean;
  search: string;
  busy: boolean;
  phone: boolean;
  folderLabel: string;
  /** Replaces the health chips (My Docs / Everyone's for editors). */
  leading?: ReactNode;
  /** Google-only view: hide the select. Admin attaches this menu to the current health chip. */
  kindMenu?: FilterChipMenu | null;
  showSyncAll: boolean;
  onChip: (chip: SourceChip) => void;
  onKind: (kind: ContentKind) => void;
  onSearch: (search: string) => void;
  onClearFolder: () => void;
  onSyncAll: () => void;
};

export const SourceFilterBar = ({
  summary,
  chip,
  kind,
  showKind,
  search,
  busy,
  phone,
  folderLabel,
  leading,
  kindMenu = null,
  showSyncAll,
  onChip,
  onKind,
  onSearch,
  onClearFolder,
  onSyncAll
}: Props): JSX.Element => {
  const capped = summary.capped || summary.truncated;
  // "All" counts Google sources only; with one-time imports listed too the number would mislead.
  const allCount = showKind && kind !== 'google' && chip === 'all' ? null : formatCount(summary.total, capped);
  // Health chips list Google sources. The open chip is the content-type trigger; All is the trigger when none is.
  const menuChip: SourceChip = chip !== null && chip !== 'all' ? chip : 'all';
  const chipMenu = (key: SourceChip): FilterChipMenu | null => !leading && kindMenu && key === menuChip ? kindMenu : null;
  const chips = leading ?? [
    <FilterChip count={allCount} key="all" label={__('All', TEXT_DOMAIN)} menu={chipMenu('all')} on={chip === 'all'} onClick={() => onChip('all')} />,
    <FilterChip count={formatCount(summary.byStatus.Error, capped)} key="attention" label={__('Needs attention', TEXT_DOMAIN)} menu={chipMenu('attention')} on={chip === 'attention'} onClick={() => onChip('attention')} />,
    <FilterChip count={formatCount(summary.syncing, capped)} key="syncing" label={__('Syncing', TEXT_DOMAIN)} menu={chipMenu('syncing')} on={chip === 'syncing'} onClick={() => onChip('syncing')} />,
    <FilterChip count={formatCount(summary.synced, capped)} key="synced" label={__('Synced', TEXT_DOMAIN)} menu={chipMenu('synced')} on={chip === 'synced'} onClick={() => onChip('synced')} />
  ];
  const extras = [
    showKind && !kindMenu ? <ContentKindSelect disabled={busy} key="kind" kind={kind} locked={chip !== null && chip !== 'all'} onKind={onKind} /> : null,
    folderLabel ? (
      <FilterChip
        key="folder"
        /* translators: %s: Drive folder name. */
        label={sprintf(__('From %s ×', TEXT_DOMAIN), folderLabel)}
        on
        onClick={onClearFolder}
      />
    ) : null
  ];

  if (phone) {
    return (
      <div aria-label={__('Filter sources', TEXT_DOMAIN)} className="dsd-chips-scroll" role="group">
        {chips}
        {extras}
      </div>
    );
  }

  return (
    <div className={leading ? 'dsd-toolbar dsd-toolbar--editor' : 'dsd-toolbar'}>
      <div aria-label={__('Filter sources', TEXT_DOMAIN)} className="dsd-toolbar__group" role="group">
        {chips}
        {extras}
      </div>
      <div className="dsd-toolbar__group">
        <SourceSearch
          disabled={busy && search === ''}
          label={__('Search sources', TEXT_DOMAIN)}
          onSearch={onSearch}
          placeholder={__('Search title or Doc', TEXT_DOMAIN)}
          value={search}
        />
        {showSyncAll ? (
          <button className="dsd-btn" disabled={busy} onClick={onSyncAll} type="button">{__('Sync all changed', TEXT_DOMAIN)}</button>
        ) : null}
      </div>
    </div>
  );
};

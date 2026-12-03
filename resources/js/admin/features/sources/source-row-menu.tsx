import { Fragment, createElement, useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import type { KeyboardEvent, ReactNode } from 'react';

import type { SourceRecord } from '../../api';
import { syncLockMessage, syncSettingsUrl } from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type IconProps = { size?: number };

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/* Icons copied from the Journey 3 boards. */
export const SyncIcon = ({ size = 16, width = 2 }: IconProps & { width?: number }): JSX.Element => (
  <svg aria-hidden="true" height={size} viewBox="0 0 24 24" width={size} {...stroke} strokeWidth={width}><path d="M21 12a9 9 0 11-2.6-6.4" /><path d="M21 3v6h-6" /></svg>
);

export const ActivityIcon = (): JSX.Element => (
  <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16" {...stroke}><path d="M4 19V5M4 15l4-5 4 3 4-6 4 4" /></svg>
);

export const DotsIcon = ({ size = 16 }: IconProps): JSX.Element => (
  <svg aria-hidden="true" fill="currentColor" height={size} viewBox="0 0 24 24" width={size}><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
);

export const PlusIcon = ({ size = 14 }: IconProps): JSX.Element => (
  <svg aria-hidden="true" fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" viewBox="0 0 24 24" width={size}><path d="M12 5v14M5 12h14" /></svg>
);

export const SearchIcon = ({ size = 16 }: IconProps): JSX.Element => (
  <svg aria-hidden="true" fill="none" height={size} stroke="#8c8f94" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24" width={size}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
);

export const ChevronRightIcon = ({ size = 16, color = '#8c8f94' }: IconProps & { color?: string }): JSX.Element => (
  <svg aria-hidden="true" fill="none" height={size} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width={size}><path d="M9 6l6 6-6 6" /></svg>
);

export const ChevronDownIcon = ({ size = 12, width = 2.5 }: IconProps & { width?: number }): JSX.Element => (
  <svg aria-hidden="true" fill="none" height={size} stroke="#50575e" strokeLinecap="round" strokeLinejoin="round" strokeWidth={width} viewBox="0 0 24 24" width={size}><path d="M6 9l6 6 6-6" /></svg>
);

export const WarningIcon = ({ size = 20, color = '#b42318' }: IconProps & { color?: string }): JSX.Element => (
  <svg aria-hidden="true" fill="none" height={size} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width={size}><path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></svg>
);

export const EditIcon = (): JSX.Element => (
  <svg aria-hidden="true" height="15" viewBox="0 0 24 24" width="15" {...stroke}><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.1 2.1 0 013 3L12 15l-4 1 1-4z" /></svg>
);

export const ExternalIcon = (): JSX.Element => (
  <svg aria-hidden="true" height="15" viewBox="0 0 24 24" width="15" {...stroke}><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /><path d="M15 3h6v6M10 14L21 3" /></svg>
);

const SwapIcon = (): JSX.Element => (
  <svg aria-hidden="true" height="15" viewBox="0 0 24 24" width="15" {...stroke}><path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 01-4 4H3" /></svg>
);

const SettingsSunIcon = (): JSX.Element => (
  <svg aria-hidden="true" height="15" viewBox="0 0 24 24" width="15" {...stroke}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>
);

export const CrossIcon = (): JSX.Element => (
  <svg aria-hidden="true" height="15" viewBox="0 0 24 24" width="15" {...stroke}><path d="M18.4 5.6L5.6 18.4M5.6 5.6l12.8 12.8" /></svg>
);

export type RowMenuItem =
  | { kind: 'divider'; key: string }
  | {
      kind: 'item';
      key: string;
      label: string;
      icon: ReactNode;
      href?: string;
      external?: boolean;
      danger?: boolean;
      /** Why the item cannot be used right now; the item stays in the menu, greyed out. */
      lockedReason?: string;
      onSelect?: () => void;
    };

type RowMenuProps = {
  label: string;
  items: RowMenuItem[];
  disabled?: boolean;
  iconSize?: number;
  menuClassName?: string;
  /** Phone folder board paints the trigger as a 44px `.btn` with a text ellipsis. */
  triggerClassName?: string;
  triggerContent?: ReactNode;
};

/**
 * "More actions" icon button with a keyboard-operable menu: arrows move, Escape and
 * Tab close, focus returns to the trigger. Painted exactly as the board's open menu.
 */
export const RowMenu = ({
  label,
  items,
  disabled = false,
  iconSize = 16,
  menuClassName = '',
  triggerClassName = 'dsd-ic',
  triggerContent
}: RowMenuProps): JSX.Element => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const menuItems = (): HTMLElement[] => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  const close = (restoreFocus: boolean) => {
    setOpen(false);

    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    menuItems()[0]?.focus();

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;

      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);

    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = menuItems();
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

  return (
    <Fragment>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={__('More actions', TEXT_DOMAIN)}
        className={open ? `${triggerClassName} is-open` : triggerClassName}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        ref={triggerRef}
        type="button"
      >
        {triggerContent ?? <DotsIcon size={iconSize} />}
      </button>
      {open ? (
        <div aria-label={label} className={['dsd-menu', menuClassName].filter(Boolean).join(' ')} onKeyDown={onKeyDown} ref={menuRef} role="menu">
          {items.map((item) => {
            if (item.kind === 'divider') {
              return <span aria-hidden="true" className="dsd-menu__divider" key={item.key} />;
            }

            const className = item.danger ? 'dsd-mi dsd-mi--danger' : 'dsd-mi';

            if (item.href) {
              return (
                <a
                  className={className}
                  href={item.href}
                  key={item.key}
                  onClick={() => setOpen(false)}
                  rel={item.external ? 'noreferrer' : undefined}
                  role="menuitem"
                  tabIndex={-1}
                  target={item.external ? '_blank' : undefined}
                >
                  {item.icon}{item.label}
                </a>
              );
            }

            return (
              <button
                aria-disabled={item.lockedReason ? 'true' : undefined}
                className={item.lockedReason ? `${className} is-locked` : className}
                key={item.key}
                onClick={() => {
                  if (item.lockedReason) {
                    return;
                  }

                  close(false);
                  item.onSelect?.();
                }}
                title={item.lockedReason}
                role="menuitem"
                tabIndex={-1}
                type="button"
              >
                {item.icon}{item.label}
                {item.lockedReason ? <span className="screen-reader-text">{item.lockedReason}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </Fragment>
  );
};

type SourceRowMenuProps = {
  source: SourceRecord;
  title: string;
  disabled?: boolean;
  /** A sync is queued or running: the items that would change the link are locked. */
  locked?: boolean;
  onChangeDoc: (source: SourceRecord) => void;
  onDetach: (source: SourceRecord) => void;
};

/** Exactly: Edit post, Open Google Doc, Change Google Doc…, Sync settings…, Detach from Google Doc…. */
export const SourceRowMenu = ({ source, title, disabled = false, locked = false, onChangeDoc, onDetach }: SourceRowMenuProps): JSX.Element => {
  const lockedReason = locked ? syncLockMessage() : undefined;
  const items: RowMenuItem[] = [
    { kind: 'item', key: 'edit', label: __('Edit post', TEXT_DOMAIN), icon: <EditIcon />, href: source.editUrl },
    { kind: 'item', key: 'open', label: __('Open Google Doc', TEXT_DOMAIN), icon: <ExternalIcon />, href: source.googleDocUrl, external: true },
    { kind: 'item', key: 'change', label: __('Change Google Doc…', TEXT_DOMAIN), icon: <SwapIcon />, lockedReason, onSelect: () => onChangeDoc(source) },
    { kind: 'item', key: 'settings', label: __('Sync settings…', TEXT_DOMAIN), icon: <SettingsSunIcon />, href: syncSettingsUrl(source.editUrl) },
    { kind: 'divider', key: 'divider' },
    { kind: 'item', key: 'detach', label: __('Detach from Google Doc…', TEXT_DOMAIN), icon: <CrossIcon />, danger: true, lockedReason, onSelect: () => onDetach(source) }
  ];

  return (
    <RowMenu
      disabled={disabled}
      items={items}
      /* translators: %s: post title. */
      label={sprintf(__('%s actions', TEXT_DOMAIN), title)}
    />
  );
};

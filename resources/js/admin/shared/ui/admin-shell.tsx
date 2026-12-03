import { Fragment, createElement, useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import type { ReactNode } from 'react';

import { getAdminConfig } from '../../config';
import { FeedbackDialog } from '../../features/feedback/feedback-dialog';
import { AdminButton } from './admin-button';
import { AdminNotice, type AdminNoticeState } from './admin-notice';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type AdminShellStatus = {
  label: ReactNode;
  value: ReactNode;
  variant?: 'default' | 'ready' | 'attention';
};

export type DailyTab = 'sources' | 'folders' | 'account';

type Props = {
  children: ReactNode;
  className?: string;
  notice?: AdminNoticeState | null;
  status?: AdminShellStatus;
  title: ReactNode;
  version: string;
  variant?: 'default' | 'setup' | 'daily';
  /** Daily variant: the highlighted tab. */
  activeTab?: DailyTab;
  /** Daily variant: header buttons on the right of the brand row. */
  actions?: ReactNode;
  /** Daily variant: Settings for administrators, My account for everyone else. */
  canManageSettings?: boolean;
  /** Daily variant: the denser folder-detail page rhythm. */
  density?: 'default' | 'detail';
  /** Daily variant: phone layout uses the bottom-bar room the board reserves. */
  reserveSelectionBar?: boolean;
};

const PHONE_QUERY = '(max-width: 782px)';

const matchesPhone = (): boolean => {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE_QUERY).matches;
};

/** True at the WordPress mobile admin breakpoint, where the phone boards apply. */
export const usePhoneLayout = (): boolean => {
  const [phone, setPhone] = useState(matchesPhone);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const list = window.matchMedia(PHONE_QUERY);
    const update = () => setPhone(list.matches);

    update();
    list.addEventListener('change', update);

    return () => list.removeEventListener('change', update);
  }, []);

  return phone;
};

const trimTrailingSlash = (value: string): string => value.replace(/\/$/, '');

/** Server-rendered viewer facts on the mount point (AdminPage::renderMount). */
export const readViewerRole = (): { canManageSettings: boolean; roleLabel: string } => {
  const data = typeof document === 'undefined' ? undefined : document.getElementById('docsync-wp-admin-root')?.dataset;

  return {
    canManageSettings: data?.canManageSettings === '1',
    roleLabel: data?.roleLabel || ''
  };
};

const markUrlFromConfig = (): string => {
  const config = getAdminConfig();

  return config.pluginUrl ? `${trimTrailingSlash(config.pluginUrl)}/resources/images/brasth-mark.png` : '';
};

export const dailyTabUrls = {
  sources: 'admin.php?page=brasth-document-sync-for-google-docs-sources',
  folders: 'admin.php?page=brasth-document-sync-for-google-docs-folders',
  activity: 'admin.php?page=brasth-document-sync-for-google-docs-logs',
  settings: 'admin.php?page=brasth-document-sync-for-google-docs',
  account: 'admin.php?page=brasth-document-sync-for-google-docs-sources&view=account'
};

type DailyShellProps = Omit<Props, 'status' | 'variant' | 'className' | 'version'> & {
  onFeedback: () => void;
};

/**
 * Sources, Folders, and My account header: brand row, optional actions, and tabs.
 * Activity and Setup keep their own shells.
 */
const DailyShell = ({
  activeTab = 'sources',
  actions,
  canManageSettings = readViewerRole().canManageSettings,
  children,
  density = 'default',
  notice,
  onFeedback,
  reserveSelectionBar = false,
  title
}: DailyShellProps): JSX.Element => {
  const phone = usePhoneLayout();
  const markUrl = markUrlFromConfig();
  const tabs: { key: DailyTab | 'activity' | 'settings'; label: string; href: string }[] = [
    { key: 'sources', label: __('Sources', TEXT_DOMAIN), href: dailyTabUrls.sources },
    { key: 'folders', label: __('Folders', TEXT_DOMAIN), href: dailyTabUrls.folders },
    { key: 'activity', label: __('Activity', TEXT_DOMAIN), href: dailyTabUrls.activity },
    canManageSettings
      ? { key: 'settings', label: __('Settings', TEXT_DOMAIN), href: dailyTabUrls.settings }
      : { key: 'account', label: __('My account', TEXT_DOMAIN), href: dailyTabUrls.account }
  ];
  const pageClassName = [
    'dsd-page',
    density === 'detail' ? 'dsd-page--detail' : '',
    reserveSelectionBar ? 'dsd-page--selection' : ''
  ].filter(Boolean).join(' ');

  return (
    <main className="docsync-wp-daily docsync-wp-daily-shell">
      <h1 className="screen-reader-text">{title}</h1>
      <header className="dsd-header">
        <div className="dsd-header__inner">
          <div className="dsd-header__row">
            <div className="dsd-brand">
              {markUrl ? <img alt="" className="dsd-brand__mark" src={markUrl} /> : <span aria-hidden="true" className="dsd-brand__mark dsd-brand__mark--fallback">B</span>}
              {phone ? (
                <strong className="dsd-brand__title">{__('Document Sync', TEXT_DOMAIN)}</strong>
              ) : (
                <div>
                  <div className="dsd-brand__title">{__('Document Sync', TEXT_DOMAIN)}</div>
                  <div className="dsd-brand__sub">{__('Google Docs → WordPress', TEXT_DOMAIN)}</div>
                </div>
              )}
            </div>
            {actions ? <div className="dsd-header__actions">{actions}</div> : null}
          </div>
          <nav aria-label={__('Document Sync', TEXT_DOMAIN)} className="dsd-tabs">
            {tabs.map((tab) => (
              <a
                aria-current={tab.key === activeTab ? 'page' : undefined}
                className={tab.key === activeTab ? 'dsd-tab is-on' : 'dsd-tab'}
                href={tab.href}
                key={tab.key}
              >
                {tab.label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <div className={pageClassName}>
        <div className="dsd-page__inner">
          {notice ? <AdminNotice className="dsd-notice" notice={notice} /> : null}
          {children}
        </div>
      </div>
      <footer className="dsd-shell-footer">
        <span>{__('Found a problem or have an idea?', TEXT_DOMAIN)}</span>
        <button className="dsd-link-button" onClick={onFeedback} type="button">{__('Create issue', TEXT_DOMAIN)}</button>
      </footer>
    </main>
  );
};

export const AdminShell = ({
  children,
  className = '',
  notice = null,
  status,
  title,
  version,
  variant = 'default',
  ...dailyProps
}: Props): JSX.Element => {
  const config = getAdminConfig();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  if (variant === 'daily') {
    return (
      <Fragment>
        <DailyShell {...dailyProps} notice={notice} onFeedback={() => setFeedbackOpen(true)} title={title}>
          {children}
        </DailyShell>
        <FeedbackDialog onOpenChange={setFeedbackOpen} open={feedbackOpen} />
      </Fragment>
    );
  }

  const markUrl = config.pluginUrl ? markUrlFromConfig() : '';
  const shellClassName = ['docsync-wp-admin-shell', variant === 'setup' ? 'docsync-wp-admin-shell--setup' : '', className].filter(Boolean).join(' ');
  const statusClassName = [
    'docsync-wp-masthead__status',
    status?.variant ? `docsync-wp-masthead__status--${status.variant}` : ''
  ].filter(Boolean).join(' ');

  return (
    <main className={shellClassName}>
      <div className="docsync-wp-admin-shell__container">
        <header className="docsync-wp-masthead">
          <div className="docsync-wp-masthead__identity">
            {markUrl ? (
              <img
                alt=""
                aria-hidden="true"
                className="docsync-wp-masthead__mark"
                height="44"
                src={markUrl}
                width="44"
              />
            ) : (
              <span aria-hidden="true" className="docsync-wp-masthead__fallback-mark">B</span>
            )}
            <div className="docsync-wp-masthead__copy">
              {variant === 'setup' ? <><h1>{__('Document Sync', TEXT_DOMAIN)}</h1><p>{__('Google Docs → WordPress', TEXT_DOMAIN)}</p></> : <><p>{__('Brasth Document Sync', TEXT_DOMAIN)}</p><h1>{title}</h1><span>{__('Version', TEXT_DOMAIN)} {version}</span></>}
            </div>
          </div>
          {status ? (
            <div className={statusClassName}>
              <strong>{status.value}</strong>
              <span>{status.label}</span>
            </div>
          ) : null}
        </header>
        {variant === 'setup' ? <nav aria-label={__('Document Sync', TEXT_DOMAIN)} className="docsync-wp-setup-tabs">
          <a href={dailyTabUrls.sources}>{__('Sources', TEXT_DOMAIN)}</a>
          <a href={dailyTabUrls.folders}>{__('Folders', TEXT_DOMAIN)}</a>
          <a href={dailyTabUrls.activity}>{__('Activity', TEXT_DOMAIN)}</a>
          <a aria-current="page" href={dailyTabUrls.settings}>{__('Settings', TEXT_DOMAIN)}</a>
        </nav> : null}

        <AdminNotice className="docsync-wp-admin-shell__notice" notice={notice} />

        <div className="docsync-wp-admin-shell__content">
          {children}
        </div>

        <footer className="docsync-wp-admin-shell__footer">
          <span>{__('Found a problem or have an idea?', TEXT_DOMAIN)}</span>
          <AdminButton onClick={() => setFeedbackOpen(true)} size="small">
            {__('Create issue', TEXT_DOMAIN)}
          </AdminButton>
        </footer>
      </div>
      <FeedbackDialog onOpenChange={setFeedbackOpen} open={feedbackOpen} />
    </main>
  );
};

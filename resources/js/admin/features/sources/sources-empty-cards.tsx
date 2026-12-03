import { createElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import type { ReactNode } from 'react';

import { dailyTabUrls } from '../../shared/ui/admin-shell';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

const iconStroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

type CardProps = {
  tone: 'doc' | 'folder' | 'upload';
  icon: ReactNode;
  name: string;
  body: string;
  cta: string;
  disabled: boolean;
  onOpen: () => void;
};

const EmptyCard = ({ tone, icon, name, body, cta, disabled, onOpen }: CardProps): JSX.Element => (
  <button className="dsd-empty-card" disabled={disabled} onClick={onOpen} type="button">
    <span aria-hidden="true" className={`dsd-empty-card__icon dsd-empty-card__icon--${tone}`}>{icon}</span>
    <span><strong className="dsd-empty-card__name">{name}</strong><span className="dsd-empty-card__body">{body}</span></span>
    <span aria-hidden={disabled} className="dsd-empty-card__cta">{cta}</span>
  </button>
);

type Props = {
  accountEmail: string;
  canAddContent: boolean;
  canUploadFiles: boolean;
  canLinkExisting: boolean;
  canManageSettings: boolean;
  onAddDoc: () => void;
  onWatchFolder: () => void;
  onUpload: () => void;
  onLinkExisting: () => void;
};

/**
 * First-run chooser: exactly Add a Google Doc, Watch a Drive folder, Upload a file.
 * Each card opens the existing Add content or folder-watch flow. Upload keeps the
 * `upload_files` capability gate and says why when it is unavailable.
 */
export const SourcesEmptyCards = ({
  accountEmail,
  canAddContent,
  canUploadFiles,
  canLinkExisting,
  canManageSettings,
  onAddDoc,
  onWatchFolder,
  onUpload,
  onLinkExisting
}: Props): JSX.Element => (
  <section className="dsd-card dsd-empty">
    <div className="dsd-empty__intro">
      <h2 className="dsd-empty__title">{__('Bring in your first Doc', TEXT_DOMAIN)}</h2>
      <p className="dsd-empty__lead">{__('Each Google Doc becomes a WordPress draft that stays in sync. You stay in Google to write; WordPress gets the update.', TEXT_DOMAIN)}</p>
    </div>
    <div className="dsd-empty__grid">
      <EmptyCard
        body={__('Paste a link or pick from Drive. One Doc, one post.', TEXT_DOMAIN)}
        cta={__('Choose a Doc →', TEXT_DOMAIN)}
        disabled={!canAddContent}
        icon={<svg height="20" viewBox="0 0 24 24" width="20" {...iconStroke}><path d="M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8z" /><path d="M14 3v5h5M8 13h8M8 17h6" /></svg>}
        name={__('Add a Google Doc', TEXT_DOMAIN)}
        onOpen={onAddDoc}
        tone="doc"
      />
      <EmptyCard
        body={__('Every Doc in the folder becomes a draft, and new ones follow.', TEXT_DOMAIN)}
        cta={__('Choose a folder →', TEXT_DOMAIN)}
        disabled={!canAddContent}
        icon={<svg height="20" viewBox="0 0 24 24" width="20" {...iconStroke}><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>}
        name={__('Watch a Drive folder', TEXT_DOMAIN)}
        onOpen={onWatchFolder}
        tone="folder"
      />
      <EmptyCard
        body={canUploadFiles
          ? __('Word, PowerPoint or PDF from your computer.', TEXT_DOMAIN)
          : __('Your WordPress role can\'t upload files. Ask an administrator for upload access.', TEXT_DOMAIN)}
        cta={__('Upload →', TEXT_DOMAIN)}
        disabled={!canUploadFiles}
        icon={<svg height="20" viewBox="0 0 24 24" width="20" {...iconStroke}><path d="M12 16V4M6 10l6-6 6 6" /><path d="M4 20h16" /></svg>}
        name={__('Upload a file', TEXT_DOMAIN)}
        onOpen={onUpload}
        tone="upload"
      />
    </div>
    <div className="dsd-empty__footer">
      {canLinkExisting ? (
        <span className="dsd-tone-muted">
          {/* An inline link in the sentence's own text run, as the board draws it. */}
          {`${__('Already have posts that came from Google Docs?', TEXT_DOMAIN)} `}
          <a
            className="dsd-link-button"
            href="#link-existing-posts"
            onClick={(event) => {
              event.preventDefault();
              onLinkExisting();
            }}
            onKeyDown={(event) => {
              if (event.key === ' ') {
                event.preventDefault();
                onLinkExisting();
              }
            }}
            role="button"
          >
            {__('Link existing posts', TEXT_DOMAIN)}
          </a>
        </span>
      ) : <span />}
      <span className="dsd-meta">
        {accountEmail
          ? sprintf(
            /* translators: %s: Google account email. */
            __('Connected as %s', TEXT_DOMAIN),
            accountEmail
          )
          : __('Google not connected', TEXT_DOMAIN)}
        {' · '}
        {canManageSettings
          ? <a href={dailyTabUrls.settings}>{__('Settings', TEXT_DOMAIN)}</a>
          : <a href={dailyTabUrls.account}>{__('My account', TEXT_DOMAIN)}</a>}
      </span>
    </div>
  </section>
);

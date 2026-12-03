import { Fragment, createElement, useEffect, useMemo, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { SourceRecord } from '../api';
import type { ContentItem, ContentKind } from '../api/journey-types';
import { getAdminConfig } from '../config';
import { ActivationGuidance } from '../features/activation/activation-guidance';
import { adviseActivation } from '../features/activation/activation-advisor';
import { ActivationResult } from '../features/activation/activation-result';
import { LinkExistingPosts } from '../features/add-content/link-existing-posts';
import { DocSourceModal } from '../features/doc-source-modal/doc-source-modal';
import { ensureLazyStyle } from '../features/doc-source-modal/lazy-drive-browser-panel';
import { BackgroundSyncPoller } from '../features/post-sync/background-sync-poller';
import { MyAccountPanel } from '../features/sources/my-account-panel';
import { SourceFilterBar, contentKindMenu } from '../features/sources/source-filter-bar';
import { SourceHealthSummary, SourcePausedSummary } from '../features/sources/source-health-summary';
import { SourceToastStack } from '../features/sources/source-toast-stack';
import { PlusIcon } from '../features/sources/source-row-menu';
import { SourceScopeFilter } from '../features/sources/source-scope-filter';
import { sourceDisplayStatus } from '../features/sources/source-status';
import {
  SourceErrorBanner,
  type SourceRowMode,
  type SourceTableContext,
  SourcesContentTable,
  SourcesPhoneList
} from '../features/sources/sources-content-table';
import { SourcesEmptyCards } from '../features/sources/sources-empty-cards';
import { SourcesLoadingRows } from '../features/sources/sources-loading-rows';
import { SourcesReconnectBanner } from '../features/sources/sources-reconnect-banner';
import { AdminShell, dailyTabUrls, usePhoneLayout } from '../shared/ui/admin-shell';
import { ConfirmDialog } from '../shared/ui/confirm-dialog';
import { CronHealthBanner } from '../shared/ui/cron-health-banner';
import { chipForStatus, type SourcesContentFilters, type SourcesContentRow, statusForChip, useSourcesApp } from './use-sources-app';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

const isAccountView = (): boolean => new URL(window.location.href).searchParams.get('view') === 'account';

const hasActiveFilters = (filters: SourcesContentFilters): boolean => {
  return Boolean(filters.search || filters.postType || filters.status || filters.folderWatchId || filters.kind !== 'all');
};

const resetFilters = (filters: SourcesContentFilters): SourcesContentFilters => ({
  ...filters,
  search: '',
  postType: '',
  status: '',
  folderWatchId: '',
  kind: 'all'
});

/** Everyone's preview rows come from the mixed listing; Google rows carry their source record. */
const previewRows = (items: ContentItem[]): { rows: SourcesContentRow[]; sources: Map<number, SourceRecord> } => {
  const sources = new Map<number, SourceRecord>();
  const rows = items.map((item): SourcesContentRow => {
    if (item.provenance.kind === 'google') {
      sources.set(item.postId, item.provenance.source);
      return { kind: 'google', postId: item.postId, importedFrom: item.provenance.importedFrom };
    }

    return { kind: 'oneTime', postId: item.postId, item };
  });

  return { rows, sources };
};

const RoleBanner = ({ roleLabel, email }: { roleLabel: string; email: string }): JSX.Element => {
  const role = roleLabel.toLowerCase();

  return (
    <section className="dsd-role-banner">
      <p>
        {role ? (
          <Fragment>
            {__('You\'re signed in as', TEXT_DOMAIN)}{' '}{/^[aeiou]/.test(role) ? __('an', TEXT_DOMAIN) : __('a', TEXT_DOMAIN)}{' '}<strong>{role}</strong>{'. '}
          </Fragment>
        ) : null}
        {__('You can add and sync your own Docs; site-wide settings are managed by', TEXT_DOMAIN)}{' '}<strong>{__('an administrator', TEXT_DOMAIN)}</strong>.
      </p>
      <span className="dsd-meta">
        {sprintf(
          /* translators: %s: Google account email, or "not connected". */
          __('Google: %s', TEXT_DOMAIN),
          email || __('not connected', TEXT_DOMAIN)
        )}
        {' · '}<a href={dailyTabUrls.account}>{__('My account', TEXT_DOMAIN)}</a>
      </span>
    </section>
  );
};

export const SourcesApp = (): JSX.Element => {
  const app = useSourcesApp();
  const phone = usePhoneLayout();
  const accountView = useMemo(isAccountView, []);
  const [syncHelpOpen, setSyncHelpOpen] = useState(false);

  useEffect(() => {
    // Add content, the one-time provenance tags, and bulk linking share the modal stylesheet.
    app.config.docSourceModalStyleUrls.forEach((href, index) => {
      ensureLazyStyle(href, `docsync-wp-doc-source-modal-style-${index}`);
    });

    app.refresh().catch((caught) => {
      app.runAction(async () => {
        throw caught instanceof Error ? caught : new Error(__('Could not load Brasth Document Sync sources.', TEXT_DOMAIN));
      }).catch(() => undefined);
    });
  }, []);

  const workspace = app.workspace;
  const canManageSettings = app.viewer.canManageSettings || Boolean(workspace?.canManageSettings);
  const enabledPostTypes = workspace
    ? workspace.availablePostTypes.filter((postType) => workspace.enabledPostTypes.includes(postType.name))
    : [];
  const googleReady = Boolean(workspace?.siteConnectionReady && app.account.connected && app.account.hasRequiredScope);
  const canCreate = Boolean(workspace && workspace.creatablePostTypes.length > 0);
  const canAddContent = Boolean(workspace?.siteConnectionReady) && canCreate;
  const canUploadFiles = canCreate && getAdminConfig().canUploadFiles;
  const canLinkExisting = googleReady && enabledPostTypes.length > 0;
  const reconnect = app.account.connectionState === 'reconnect_required';
  const filters = app.sourceFilters;
  const sourceById = useMemo(() => new Map(app.sources.map((source) => [source.postId, source])), [app.sources]);
  const folderNames = useMemo(() => Object.fromEntries(app.folderWatches.map((watch) => [watch.id, watch.folderName])), [app.folderWatches]);
  const postTypeLabels = useMemo(() => Object.fromEntries((workspace?.availablePostTypes ?? []).map((item) => [item.name, item.label])), [workspace]);
  const rowMode: SourceRowMode = canManageSettings ? 'admin' : filters.scope === 'accessible' ? 'readOnly' : 'mine';
  const errorSource = rowMode === 'readOnly'
    ? undefined
    : app.rows
      .map((row) => row.kind === 'google' ? sourceById.get(row.postId) : undefined)
      .find((source): source is SourceRecord => Boolean(source && sourceDisplayStatus(source) === 'Error'));

  const apply = (next: SourcesContentFilters) => {
    void app.applySourceFilters(next);
  };
  // Status and folder filters only describe Google sources. Mixed and one-time listings clear them.
  const chooseKind = (kind: ContentKind) => {
    if (kind === 'google') {
      apply({ ...filters, kind });
      return;
    }

    apply({ ...filters, kind, status: '', folderWatchId: '' });
  };
  const googleScoped = filters.kind === 'google' || filters.status !== '';
  const kindMenu = app.hasOneTimeContent && googleScoped ? contentKindMenu(chooseKind) : null;

  if (app.matchView.open && workspace) {
    return (
      <LinkExistingPosts
        initialJobId={app.matchView.jobId}
        onExit={app.closeMatchView}
        onLinked={app.handleMatchLinked}
        postTypes={enabledPostTypes}
      />
    );
  }

  const context: SourceTableContext = {
    busy: app.busy,
    folderNames,
    postTypeLabels,
    waitingOwnerId: reconnect ? app.config.currentUserId : null,
    onSync: (postId) => void app.syncOne(postId),
    onChangeDoc: app.openChangeDoc,
    onDetach: app.setDetachCandidate
  };
  const addDisabled = !workspace || !canAddContent || reconnect;
  const openAdd = () => {
    if (!addDisabled) {
      app.openAddContent('google');
    }
  };
  const headerActions = accountView ? null : phone ? (
    <button aria-disabled={addDisabled} aria-label={__('Add content', TEXT_DOMAIN)} className={`dsd-btn dsd-btn--primary dsd-btn--icon${workspace ? '' : ' is-inert'}`} onClick={openAdd} type="button">
      <PlusIcon size={18} />
    </button>
  ) : (
    <Fragment>
      {canManageSettings ? (
        <button
          aria-disabled={!workspace || !canAddContent}
          className={`dsd-btn${workspace ? '' : ' is-inert'}`}
          onClick={() => workspace && canAddContent && app.openWatchFolder()}
          type="button"
        >
          {__('Watch a folder', TEXT_DOMAIN)}
        </button>
      ) : null}
      <button aria-disabled={addDisabled} className={`dsd-btn dsd-btn--primary${workspace ? '' : ' is-inert'}`} onClick={openAdd} type="button">
        <PlusIcon />{__('Add content', TEXT_DOMAIN)}
      </button>
    </Fragment>
  );

  const renderListing = (mode: SourceRowMode, toolbar: JSX.Element | null, extra: JSX.Element | null = null) => {
    if (phone) {
      return (
        <Fragment>
          {toolbar}
          {app.rows.length > 0 ? <SourcesPhoneList context={context} rows={app.rows} sourceById={sourceById} /> : null}
          {app.hasMoreSources ? (
            <button className="dsd-btn" disabled={app.busy} onClick={() => void app.loadMoreSources()} type="button">{__('Load more', TEXT_DOMAIN)}</button>
          ) : null}
          {extra}
        </Fragment>
      );
    }

    return (
      <section className="dsd-card">
        {toolbar}
        {app.rows.length > 0 ? (
          <SourcesContentTable context={context} mode={mode} rows={app.rows} sourceById={sourceById} wideActions={!canManageSettings} />
        ) : (
          <div className="dsd-table-note">
            {hasActiveFilters(filters) ? (
              <Fragment>
                {__('No sources match these filters.', TEXT_DOMAIN)}{' '}
                <button className="dsd-link-button" onClick={() => apply(resetFilters(filters))} type="button">{__('Reset filters', TEXT_DOMAIN)}</button>
              </Fragment>
            ) : mode === 'readOnly' ? __('No one else\'s Docs are shared with you yet.', TEXT_DOMAIN) : __('You have no Docs here yet.', TEXT_DOMAIN)}
          </div>
        )}
        {app.hasMoreSources ? (
          <div className="dsd-load-more">
            <button className="dsd-btn" disabled={app.busy} onClick={() => void app.loadMoreSources()} type="button">{__('Load more', TEXT_DOMAIN)}</button>
          </div>
        ) : null}
        {app.contentTruncated ? (
          <div className="dsd-table-note" role="status">
            {__('Sources stopped after scanning 2,000 posts for this view. Search or pick a post type to see the rest.', TEXT_DOMAIN)}
          </div>
        ) : null}
        {extra}
      </section>
    );
  };

  const filterBar = (leading?: JSX.Element) => workspace ? (
    <SourceFilterBar
      busy={app.busy}
      chip={chipForStatus(filters.status)}
      folderLabel={filters.folderWatchId ? folderNames[filters.folderWatchId] || filters.folderWatchId : ''}
      kind={filters.kind}
      kindMenu={kindMenu}
      leading={leading}
      onChip={(chip) => apply({ ...filters, status: statusForChip(chip), kind: chip === 'all' ? filters.kind : 'all' })}
      onClearFolder={() => apply({ ...filters, folderWatchId: '' })}
      onKind={chooseKind}
      onSearch={(search) => apply({ ...filters, search })}
      onSyncAll={() => void app.syncAll()}
      phone={phone}
      search={filters.search}
      showKind={app.hasOneTimeContent}
      showSyncAll={canManageSettings}
      summary={workspace.sourceSummary}
    />
  ) : null;

  const renderBody = (): JSX.Element => {
    if (accountView) {
      return (
        <MyAccountPanel
          account={app.account}
          busy={app.busy}
          onChanged={app.refresh}
          onConnect={() => void app.connectGoogle()}
          runAction={app.runAction}
          siteReady={Boolean(workspace?.siteConnectionReady)}
        />
      );
    }

    if (!workspace) {
      return <SourcesLoadingRows phone={phone} />;
    }

    const advisor = adviseActivation({ workspace, account: app.account });
    const guidance = !reconnect && ['site_needs_admin', 'account_disconnected', 'scope_outdated'].includes(advisor.state) ? (
      <ActivationGuidance
        account={app.account}
        busy={app.busy}
        onConnect={app.connectGoogle}
        onCreateSource={() => app.openAddContent('google')}
        setupUrl={dailyTabUrls.settings}
        workspace={workspace}
      />
    ) : null;
    const notices = (
      <Fragment>
        <CronHealthBanner health={workspace.cronHealth} />
        {app.activationSource ? <ActivationResult busy={app.busy} onRetry={app.retryActivationSource} source={app.activationSource} /> : null}
      </Fragment>
    );
    const empty = app.rows.length === 0 && !hasActiveFilters(filters) && workspace.sourceSummary.total === 0 && !app.hasOneTimeContent;

    if (empty) {
      return (
        <Fragment>
          {guidance}
          {notices}
          <SourcesEmptyCards
            accountEmail={app.account.connected ? app.account.googleAccountEmail || '' : ''}
            canAddContent={canAddContent && !reconnect}
            canLinkExisting={canLinkExisting}
            canManageSettings={canManageSettings}
            canUploadFiles={canUploadFiles}
            onAddDoc={() => app.openAddContent('google')}
            onLinkExisting={app.openMatchView}
            onUpload={() => app.openAddContent('upload')}
            onWatchFolder={app.openWatchFolder}
          />
        </Fragment>
      );
    }

    if (reconnect) {
      return (
        <Fragment>
          <SourcesReconnectBanner
            busy={app.busy}
            capped={workspace.sourceSummary.capped}
            email={app.account.googleAccountEmail || ''}
            onReconnect={() => void app.connectGoogle()}
            pausedCount={workspace.sourceSummary.mine}
            signedOutAt={app.account.signedOutAt}
          />
          <SourcePausedSummary summary={workspace.sourceSummary} />
          {notices}
          {renderListing(rowMode, null)}
        </Fragment>
      );
    }

    const banner = errorSource ? (
      <SourceErrorBanner
        busy={app.busy}
        onRetry={(postId) => void app.syncOne(postId)}
        phone={phone}
        postTypeLabel={postTypeLabels[errorSource.postType] || errorSource.postType}
        source={errorSource}
      />
    ) : null;

    if (!canManageSettings) {
      const preview = previewRows(app.previewItems);
      const scopeChips = (
        <SourceScopeFilter
          contentMenu={kindMenu}
          disabled={app.busy}
          onScope={(scope) => apply({ ...filters, scope })}
          scope={filters.scope}
          summary={workspace.sourceSummary}
        />
      );

      return (
        <Fragment>
          {guidance}
          <RoleBanner email={app.account.connected ? app.account.googleAccountEmail || '' : ''} roleLabel={app.viewer.roleLabel} />
          {banner}
          {notices}
          {renderListing(rowMode, filterBar(scopeChips), phone ? null : (
            <div className="dsd-table-note">{__('"Everyone\'s" shows other editors\' Docs read-only. You can sync a Doc only if your Google account can open it.', TEXT_DOMAIN)}</div>
          ))}
          {filters.scope === 'mine' && preview.rows.length > 0 && !phone ? (
            <section aria-label={__('Everyone\'s tab preview', TEXT_DOMAIN)} className="dsd-card dsd-preview">
              <div className="dsd-preview__label">{__('Everyone\'s tab · preview', TEXT_DOMAIN)}</div>
              <SourcesContentTable context={context} mode="readOnly" rows={preview.rows} sourceById={preview.sources} wideActions />
            </section>
          ) : null}
        </Fragment>
      );
    }

    return (
      <Fragment>
        {guidance}
        <SourceHealthSummary lastRunAt={workspace.cronHealth?.lastRunAt} nextRunAt={workspace.cronHealth?.nextRunAt} phone={phone} summary={workspace.sourceSummary} />
        {banner}
        {notices}
        {renderListing('admin', filterBar())}
        {!phone ? (
          <Fragment>
            <p className="dsd-footnote">
              {__('Google Docs is the source of truth — syncing overwrites a linked post\'s content.', TEXT_DOMAIN)}{' '}
              <button aria-expanded={syncHelpOpen} className="dsd-link-button" onClick={() => setSyncHelpOpen((open) => !open)} type="button">{__('How sync works', TEXT_DOMAIN)}</button>
            </p>
            {syncHelpOpen ? (
              <p className="dsd-help">{__('Each sync exports the Google Doc and replaces the linked post\'s content. Edit in Google Docs; changes made in WordPress are replaced on the next sync.', TEXT_DOMAIN)}</p>
            ) : null}
          </Fragment>
        ) : null}
      </Fragment>
    );
  };

  const newTarget = workspace?.creatablePostTypes[0] ? { mode: 'new' as const, postType: workspace.creatablePostTypes[0] } : null;

  return (
    <AdminShell
      actions={headerActions}
      activeTab={accountView ? 'account' : 'sources'}
      canManageSettings={canManageSettings}
      notice={app.notice}
      title={accountView ? __('My account', TEXT_DOMAIN) : __('Sources', TEXT_DOMAIN)}
      variant="daily"
      version={app.config.version}
    >
      {app.trackedSourceIds.map((postId) => (
        <BackgroundSyncPoller
          key={postId}
          onError={(message) => app.handleSourcePollingError(postId, message)}
          onStatus={app.handleSourceStatus}
          onTerminal={app.handleSourceTerminal}
          onTimeout={() => app.handleSourcePollingTimeout(postId)}
          postId={postId}
        />
      ))}
      {renderBody()}
      <SourceToastStack onDismiss={app.dismissToast} toasts={app.toasts} />
      {workspace ? (
        <DocSourceModal
          initialIntent={app.sourceIntent}
          initialView={app.sourceView}
          isOpen={app.sourceModalOpen}
          onClose={app.closeSourceModal}
          onCompleted={app.handleSourceCreated}
          onFolderWatchCreated={() => {
            void app.refresh();
          }}
          onImported={app.handleImported}
          target={app.sourceModalOpen ? app.changeTarget ?? newTarget : null}
        />
      ) : null}
      <ConfirmDialog
        busy={app.busy}
        confirmLabel={__('Detach', TEXT_DOMAIN)}
        description={__('The post keeps its current content, media, and revisions. It stops updating from the Google Doc.', TEXT_DOMAIN)}
        open={app.detachCandidate !== null}
        title={__('Detach from Google Doc?', TEXT_DOMAIN)}
        variant="danger"
        onConfirm={() => void app.detachConfirmed()}
        onOpenChange={(open) => {
          if (!open) {
            app.setDetachCandidate(null);
          }
        }}
      />
    </AdminShell>
  );
};

import { createElement, Fragment, useEffect, useLayoutEffect, useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import type { FolderStopMembers, FolderWatchRecord } from '../api';
import { DocSourceModal } from '../features/doc-source-modal/doc-source-modal';
import { FolderWatchDetailPage } from '../features/folder-watches/folder-watch-detail-page';
import { FolderWatchesView } from '../features/folder-watches/folder-watches-view';
import { useFolderWatchRoute } from '../features/folder-watches/use-folder-watch-route';
import { useFolderWatches } from '../features/folder-watches/use-folder-watches';
import { MyAccountPanel } from '../features/sources/my-account-panel';
import { PlusIcon } from '../features/sources/source-row-menu';
import { SourcesTableSkeleton } from '../features/sources/sources-table';
import { AdminShell, readViewerRole, usePhoneLayout } from '../shared/ui/admin-shell';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

const isAccountView = (): boolean => new URLSearchParams(window.location.search).get('view') === 'account';

export const FoldersApp = (): JSX.Element => {
  const app = useFolderWatches();
  const route = useFolderWatchRoute();
  const phone = usePhoneLayout();
  const accountView = useMemo(isAccountView, []);
  const viewer = readViewerRole();
  const workspace = app.workspace;
  const activeWatch = route.watchId
    ? app.watches.find((watch) => watch.id === route.watchId) ?? null
    : null;
  const canManageSettings = viewer.canManageSettings || Boolean(workspace?.canManageSettings);
  const canWatch = Boolean(workspace && workspace.creatablePostTypes.length > 0);
  const postTypeLabel = activeWatch
    ? workspace?.availablePostTypes.find((postType) => postType.name === activeWatch.postType)?.label ?? ''
    : '';

  useEffect(() => {
    app.refresh().catch((caught) => {
      app.runAction(async () => {
        throw caught instanceof Error ? caught : new Error(__('Could not load Drive folder watches.', TEXT_DOMAIN));
      }).catch(() => undefined);
    });
  }, []);

  useLayoutEffect(() => {
    if (!route.watchId || activeWatch) {
      return;
    }

    if (app.wasStopped(route.watchId)) {
      route.closeWatch();
      return;
    }

    if (app.watches.length === 0) {
      return;
    }

    app.setNotice({
      type: 'error',
      message: __('That folder watch could not be found.', TEXT_DOMAIN)
    });
    route.closeWatch();
  }, [activeWatch, app.watches.length, route.watchId]);

  const stopWatch = (watch: FolderWatchRecord, members: FolderStopMembers): Promise<void> => {
    return app.onStop(watch, members);
  };

  const openWatchFolder = () => {
    if (canWatch) {
      app.openSourceModal('folder');
    }
  };

  const headerActions = accountView || (activeWatch && !phone) ? null : phone ? (
    <button
      aria-disabled={!canWatch}
      aria-label={__('Watch a folder', TEXT_DOMAIN)}
      className={`dsd-btn dsd-btn--primary dsd-btn--icon${workspace ? '' : ' is-inert'}`}
      onClick={openWatchFolder}
      type="button"
    >
      <PlusIcon size={18} />
    </button>
  ) : (
    <Fragment>
      <button
        aria-disabled={!canWatch}
        className={`dsd-btn${workspace ? '' : ' is-inert'}`}
        onClick={() => canWatch && app.openSourceModal('document')}
        type="button"
      >
        {__('Add content', TEXT_DOMAIN)}
      </button>
      <button
        aria-disabled={!canWatch}
        className={`dsd-btn dsd-btn--primary dsd-btn--flat${workspace ? '' : ' is-inert'}`}
        onClick={openWatchFolder}
        type="button"
      >
        <PlusIcon />{__('Watch a folder', TEXT_DOMAIN)}
      </button>
    </Fragment>
  );

  const body = (): JSX.Element => {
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
      return <SourcesTableSkeleton />;
    }

    if (route.watchId && activeWatch) {
      return (
        <FolderWatchDetailPage
          busy={app.busy}
          currentUserId={app.config.currentUserId}
          onBack={route.closeWatch}
          onPause={app.onPause}
          onResume={app.onResume}
          onSave={app.saveWatch}
          onScan={app.onScan}
          onStop={stopWatch}
          phone={phone}
          postTypeLabel={postTypeLabel}
          watch={activeWatch}
        />
      );
    }

    return (
      <FolderWatchesView
        busy={app.busy}
        currentUserId={app.config.currentUserId}
        onCreateWatch={() => app.openSourceModal('folder')}
        onManage={(watch) => route.openWatch(watch.id)}
        onSettings={(watch) => route.openWatch(watch.id, { settings: true })}
        onPause={app.onPause}
        onResume={app.onResume}
        onScan={app.onScan}
        onStop={stopWatch}
        phone={phone}
        watches={app.watches}
        workspace={workspace}
      />
    );
  };

  const title = accountView
    ? __('My account', TEXT_DOMAIN)
    : activeWatch
      ? activeWatch.folderName
      : __('Folders', TEXT_DOMAIN);

  return (
    <AdminShell
      actions={headerActions}
      activeTab={accountView ? 'account' : 'folders'}
      canManageSettings={canManageSettings}
      density={activeWatch && !accountView ? 'detail' : 'default'}
      notice={app.notice}
      reserveSelectionBar={phone && !accountView && Boolean(activeWatch)}
      title={title}
      variant="daily"
      version={app.config.version}
    >
      {body()}
      {workspace ? (
        <DocSourceModal
          initialIntent={app.sourceIntent}
          isOpen={app.sourceModalOpen}
          onClose={app.closeSourceModal}
          onCompleted={() => undefined}
          onFolderWatchCreated={() => {
            void app.refresh();
            app.closeSourceModal();
          }}
          target={app.sourceModalOpen && workspace.creatablePostTypes[0] ? { mode: 'new', postType: workspace.creatablePostTypes[0] } : null}
        />
      ) : null}
    </AdminShell>
  );
};

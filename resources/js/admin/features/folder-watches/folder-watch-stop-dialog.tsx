import { createElement, useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { FolderStopMembers, FolderWatchRecord } from '../../api';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type Props = {
  busy: boolean;
  watch: FolderWatchRecord | null;
  onCancel: () => void;
  onStop: (watch: FolderWatchRecord, members: FolderStopMembers) => void;
};

/**
 * Destructive confirmation for Stop watching. The only choice is what happens to
 * member posts; their content, media, and revisions stay in WordPress either way.
 */
export const FolderWatchStopDialog = ({ busy, watch, onCancel, onStop }: Props): JSX.Element => {
  const [members, setMembers] = useState<FolderStopMembers>('keep');

  useEffect(() => {
    setMembers('keep');
  }, [watch?.id]);

  return (
    <ConfirmDialog
      busy={busy}
      confirmLabel={__('Stop watching', TEXT_DOMAIN)}
      description={__('New Docs in this folder will no longer become posts. Posts, media, and revisions stay in WordPress either way.', TEXT_DOMAIN)}
      open={watch !== null}
      title={sprintf(
        /* translators: %s: Drive folder name. */
        __('Stop watching %s?', TEXT_DOMAIN),
        watch?.folderName ?? ''
      )}
      variant="danger"
      onConfirm={() => {
        if (watch) {
          onStop(watch, members);
        }
      }}
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
    >
      <fieldset className="dsd-stop-options">
        <legend>{__('Posts this folder created', TEXT_DOMAIN)}</legend>
        <label>
          <input checked={members === 'keep'} disabled={busy} name="dsd-stop-members" onChange={() => setMembers('keep')} type="radio" value="keep" />
          <span>
            <strong>{__('Keep the Google Doc link', TEXT_DOMAIN)}</strong>
            <span>{__('Removes only the folder association. The Google Doc link, owner, and the post\'s own sync settings stay. The folder schedule stops. The post\'s own interval, or the site default, applies, and that can be off.', TEXT_DOMAIN)}</span>
          </span>
        </label>
        <label>
          <input checked={members === 'detach'} disabled={busy} name="dsd-stop-members" onChange={() => setMembers('detach')} type="radio" value="detach" />
          <span>
            <strong>{__('Remove the Google Doc link', TEXT_DOMAIN)}</strong>
            <span>{__('Removes the Google Doc link and schedule. The post, its media, and its revisions stay in WordPress.', TEXT_DOMAIN)}</span>
          </span>
        </label>
      </fieldset>
    </ConfirmDialog>
  );
};

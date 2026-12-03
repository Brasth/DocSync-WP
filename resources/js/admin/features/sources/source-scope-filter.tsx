import { Fragment, createElement } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import type { OwnershipScope, WorkspaceSourceSummary } from '../../api';
import { FilterChip } from './source-filter-bar';
import type { FilterChipMenu } from './source-filter-bar';
import { formatCount } from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type Props = {
  scope: OwnershipScope;
  summary: WorkspaceSourceSummary;
  disabled?: boolean;
  onScope: (scope: OwnershipScope) => void;
  /** Open from the current ownership chip in the Google-only view. */
  contentMenu?: FilterChipMenu | null;
};

/**
 * My Docs (the viewer is the Google sync owner) and Everyone's (other owners' items
 * this WordPress user may see, shown read-only). Counts come from the workspace summary.
 */
export const SourceScopeFilter = ({ scope, summary, disabled = false, onScope, contentMenu = null }: Props): JSX.Element => {
  const capped = summary.capped || summary.truncated;

  return (
    <Fragment>
      <FilterChip
        count={formatCount(summary.mine, capped)}
        disabled={disabled}
        label={__('My Docs', TEXT_DOMAIN)}
        menu={contentMenu && scope === 'mine' ? contentMenu : null}
        on={scope === 'mine'}
        onClick={() => onScope('mine')}
      />
      <FilterChip
        count={formatCount(summary.others, capped)}
        disabled={disabled}
        label={__('Everyone\'s', TEXT_DOMAIN)}
        menu={contentMenu && scope === 'accessible' ? contentMenu : null}
        on={scope === 'accessible'}
        onClick={() => onScope('accessible')}
      />
    </Fragment>
  );
};

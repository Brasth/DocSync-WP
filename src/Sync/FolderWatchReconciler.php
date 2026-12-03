<?php
/**
 * Reconciles folder-watch pending IDs after an edit.
 *
 * @package DocSyncWP
 */

declare(strict_types=1);

namespace DocSyncWP\Sync;

defined( 'ABSPATH' ) || exit;

/**
 * Pure pending-list math so exclude/include cannot duplicate posts.
 */
final class FolderWatchReconciler {
	/**
	 * Rebuild pending IDs from inventory + excludes + already-linked Docs.
	 *
	 * Newly excluded IDs leave pending. Newly included in-scope IDs re-enter
	 * pending only when they are not already linked to a WordPress post.
	 *
	 * @param array<int,string> $pending           Current pending file IDs.
	 * @param array<int,string> $excluded          Excluded file IDs.
	 * @param array<int,string> $in_scope_file_ids Selectable Docs in the watched tree.
	 * @param array<int,string> $linked_file_ids   File IDs already linked to a post.
	 * @return array<int,string>
	 */
	public function reconcilePending(
		array $pending,
		array $excluded,
		array $in_scope_file_ids,
		array $linked_file_ids
	): array {
		$excluded_set = array_fill_keys( $this->sanitizeIds( $excluded ), true );
		$linked_set   = array_fill_keys( $this->sanitizeIds( $linked_file_ids ), true );
		$in_scope     = $this->sanitizeIds( $in_scope_file_ids );
		$in_scope_set = array_fill_keys( $in_scope, true );
		$next         = array();

		foreach ( $this->sanitizeIds( $pending ) as $file_id ) {
			if ( isset( $in_scope_set[ $file_id ] ) && ! isset( $excluded_set[ $file_id ] ) && ! isset( $linked_set[ $file_id ] ) ) {
				$next[] = $file_id;
			}
		}

		$pending_set = array_fill_keys( $next, true );

		foreach ( $in_scope as $file_id ) {
			if ( isset( $excluded_set[ $file_id ] ) || isset( $linked_set[ $file_id ] ) || isset( $pending_set[ $file_id ] ) ) {
				continue;
			}

			$next[]                  = $file_id;
			$pending_set[ $file_id ] = true;
		}

		return array_values( $next );
	}

	/**
	 * Exclude selected IDs: they join the exclusion list and leave pending and failed.
	 *
	 * @param array<int,string> $pending  Pending file IDs.
	 * @param array<int,mixed>  $failed   Failed entries (`fileId`, `code`, ...).
	 * @param array<int,string> $excluded Excluded file IDs.
	 * @param array<int,string> $ids      Selected file IDs.
	 * @return array{pending:array<int,string>,failed:array<int,mixed>,excluded:array<int,string>,added:array<int,string>}
	 */
	public function excludeSelected( array $pending, array $failed, array $excluded, array $ids ): array {
		$excluded = $this->sanitizeIds( $excluded );
		$current  = array_fill_keys( $excluded, true );
		$added    = array();

		foreach ( $this->sanitizeIds( $ids ) as $file_id ) {
			if ( ! isset( $current[ $file_id ] ) ) {
				$excluded[]          = $file_id;
				$current[ $file_id ] = true;
				$added[]             = $file_id;
			}
		}

		return array(
			'pending'  => $this->withoutIds( $this->sanitizeIds( $pending ), $added ),
			'failed'   => $this->withoutFailed( $failed, $added ),
			'excluded' => $excluded,
			'added'    => $added,
		);
	}

	/**
	 * Re-queue selected IDs for import: they join pending and leave failed.
	 *
	 * IDs already pending are reported as not added, so repeating a request
	 * changes nothing.
	 *
	 * @param array<int,string> $pending Pending file IDs.
	 * @param array<int,mixed>  $failed  Failed entries.
	 * @param array<int,string> $ids     Selected file IDs.
	 * @return array{pending:array<int,string>,failed:array<int,mixed>,added:array<int,string>}
	 */
	public function requeueSelected( array $pending, array $failed, array $ids ): array {
		$pending = $this->sanitizeIds( $pending );
		$current = array_fill_keys( $pending, true );
		$added   = array();

		foreach ( $this->sanitizeIds( $ids ) as $file_id ) {
			if ( ! isset( $current[ $file_id ] ) ) {
				$pending[]           = $file_id;
				$current[ $file_id ] = true;
				$added[]             = $file_id;
			}
		}

		return array(
			'pending' => $pending,
			'failed'  => $this->withoutFailed( $failed, $this->sanitizeIds( $ids ) ),
			'added'   => $added,
		);
	}

	/**
	 * IDs from a list minus a removal list.
	 *
	 * @param array<int,string> $ids    IDs.
	 * @param array<int,string> $remove IDs to remove.
	 * @return array<int,string>
	 */
	private function withoutIds( array $ids, array $remove ): array {
		$remove_set = array_fill_keys( $remove, true );

		return array_values(
			array_filter(
				$ids,
				static function ( string $id ) use ( $remove_set ): bool {
					return ! isset( $remove_set[ $id ] );
				}
			)
		);
	}

	/**
	 * Failed entries whose file ID is not in the removal list.
	 *
	 * @param array<int,mixed>  $failed Failed entries.
	 * @param array<int,string> $remove IDs to remove.
	 * @return array<int,mixed>
	 */
	private function withoutFailed( array $failed, array $remove ): array {
		$remove_set = array_fill_keys( $remove, true );
		$kept       = array();

		foreach ( $failed as $entry ) {
			$file_id = is_array( $entry ) && isset( $entry['fileId'] ) ? sanitize_text_field( (string) $entry['fileId'] ) : '';

			if ( '' !== $file_id && ! isset( $remove_set[ $file_id ] ) ) {
				$kept[] = $entry;
			}
		}

		return $kept;
	}

	/**
	 * Normalize a list of Drive file IDs.
	 *
	 * @param array<int,mixed> $ids Raw IDs.
	 * @return array<int,string>
	 */
	private function sanitizeIds( array $ids ): array {
		$clean = array();

		foreach ( $ids as $id ) {
			if ( ! is_scalar( $id ) ) {
				continue;
			}

			$id = sanitize_text_field( (string) $id );

			if ( '' !== $id ) {
				$clean[] = $id;
			}
		}

		return array_values( array_unique( $clean ) );
	}
}

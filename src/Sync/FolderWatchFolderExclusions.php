<?php
/**
 * Whole-subfolder exclusions for a folder watch.
 *
 * @package DocSyncWP
 */

declare(strict_types=1);

namespace DocSyncWP\Sync;

defined( 'ABSPATH' ) || exit;

/**
 * Pure helpers that turn a watch's excluded folder IDs into excluded Docs.
 *
 * A watch stores `excludedFolderIds`. Excluding a folder excludes every Doc
 * under it, including Docs in nested folders and Docs added later, without
 * touching the per-Doc `excludedFileIds` list.
 */
final class FolderWatchFolderExclusions {
	/**
	 * Folder IDs excluded directly or through an excluded ancestor.
	 *
	 * @param array<string,mixed> $watch   Watch record.
	 * @param array<int,mixed>    $folders Walked folder nodes (`id`, `parentId`), parents before children.
	 * @return array<string,bool> Excluded folder ID => true.
	 */
	public static function folderSet( array $watch, array $folders ): array {
		$direct = array();

		foreach ( (array) ( $watch['excludedFolderIds'] ?? array() ) as $folder_id ) {
			if ( is_scalar( $folder_id ) && '' !== (string) $folder_id ) {
				$direct[ (string) $folder_id ] = true;
			}
		}

		if ( array() === $direct ) {
			return array();
		}

		$excluded = array();

		// The walk is breadth-first, so a parent is always decided before its children.
		foreach ( $folders as $folder ) {
			if ( ! is_array( $folder ) || ! isset( $folder['id'] ) ) {
				continue;
			}

			$id        = (string) $folder['id'];
			$parent_id = isset( $folder['parentId'] ) ? (string) $folder['parentId'] : '';

			// The watched folder itself (no parent) cannot be excluded; stopping the watch does that.
			if ( '' !== $parent_id && ( isset( $direct[ $id ] ) || isset( $excluded[ $parent_id ] ) ) ) {
				$excluded[ $id ] = true;
			}
		}

		return $excluded;
	}

	/**
	 * File IDs of listed Docs that sit under an excluded folder.
	 *
	 * @param array<string,mixed> $watch   Watch record.
	 * @param array<string,mixed> $listing Inventory listing with `documents` and `folders`.
	 * @return array<int,string>
	 */
	public static function fileIds( array $watch, array $listing ): array {
		$folders = self::folderSet( $watch, (array) ( $listing['folders'] ?? array() ) );

		if ( array() === $folders ) {
			return array();
		}

		$file_ids = array();

		foreach ( (array) ( $listing['documents'] ?? array() ) as $document ) {
			if ( ! is_array( $document ) || ! isset( $document['fileId'], $document['parentFolderId'] ) ) {
				continue;
			}

			if ( isset( $folders[ (string) $document['parentFolderId'] ] ) ) {
				$file_ids[] = sanitize_text_field( (string) $document['fileId'] );
			}
		}

		return array_values( array_unique( $file_ids ) );
	}

	/**
	 * Every excluded file ID: Docs excluded one by one plus Docs in excluded folders.
	 *
	 * @param array<string,mixed> $watch   Watch record.
	 * @param array<string,mixed> $listing Inventory listing.
	 * @return array<int,string>
	 */
	public static function effectiveFileIds( array $watch, array $listing ): array {
		$own = array();

		foreach ( (array) ( $watch['excludedFileIds'] ?? array() ) as $file_id ) {
			if ( is_scalar( $file_id ) && '' !== (string) $file_id ) {
				$own[] = sanitize_text_field( (string) $file_id );
			}
		}

		return array_values( array_unique( array_merge( $own, self::fileIds( $watch, $listing ) ) ) );
	}
}

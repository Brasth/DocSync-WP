<?php
/**
 * Hierarchical, paged folder-watch inventory with per-Doc state.
 *
 * @package DocSyncWP
 */

declare(strict_types=1);

namespace DocSyncWP\Sync;

use DocSyncWP\Google\DriveFolderInventory;
use WP_Error;
use WP_Post;

defined( 'ABSPATH' ) || exit;

/**
 * Joins the owner's capped Drive inventory with the watch record and linked posts.
 *
 * Reads only: listing never queues a sync or import and never writes meta.
 * The Drive walk keeps its 50-Doc and depth-3 caps; `complete` is false when
 * the walk overflowed or more pages remain, and counts cover loaded Docs only.
 */
final class FolderWatchInventoryService {
	public const MAX_LIMIT     = DriveFolderInventory::MAX_DOCUMENTS;
	public const DEFAULT_LIMIT = DriveFolderInventory::MAX_DOCUMENTS;

	private const CURSOR_PATTERN  = '/^o([0-9]{1,4})$/';
	private const FOLDER_PATTERN  = '/^[A-Za-z0-9_-]{1,200}$/';
	private const ALLOWED_PARAMS  = array( 'parent', 'cursor', 'limit', 'status' );
	private const IGNORED_PREFIX  = '_';
	private const ROUTE_ARGUMENTS = array( 'id', 'rest_route' );

	/**
	 * Folder watch service.
	 *
	 * @var FolderWatchService
	 */
	private FolderWatchService $folder_watches;

	/**
	 * Folder inventory.
	 *
	 * @var DriveFolderInventory
	 */
	private DriveFolderInventory $inventory;

	/**
	 * Source repository.
	 *
	 * @var SourceRepository
	 */
	private SourceRepository $sources;

	/**
	 * Display-state mapper.
	 *
	 * @var SourceDisplayStatus
	 */
	private SourceDisplayStatus $display_status;

	/**
	 * Constructor.
	 *
	 * @param FolderWatchService   $folder_watches Folder watch service.
	 * @param DriveFolderInventory $inventory      Folder inventory.
	 * @param SourceRepository     $sources        Source repository.
	 * @param SourceDisplayStatus  $display_status Display-state mapper.
	 */
	public function __construct(
		FolderWatchService $folder_watches,
		DriveFolderInventory $inventory,
		SourceRepository $sources,
		SourceDisplayStatus $display_status
	) {
		$this->folder_watches = $folder_watches;
		$this->inventory      = $inventory;
		$this->sources        = $sources;
		$this->display_status = $display_status;
	}

	/**
	 * Inventory page for a watch the user may open (owner or site manager).
	 *
	 * @param string              $watch_id Watch ID.
	 * @param int                 $user_id  User ID.
	 * @param array<string,mixed> $params   Query parameters: parent, cursor, limit, status.
	 * @return array<string,mixed>|WP_Error
	 */
	public function inventoryForUser( string $watch_id, int $user_id, array $params ): array|WP_Error {
		$query = $this->parseQuery( $params );

		if ( is_wp_error( $query ) ) {
			return $query;
		}

		$watch = $this->folder_watches->getRecordForUser( $watch_id, $user_id );

		if ( is_wp_error( $watch ) ) {
			return $watch;
		}

		$owner_id = absint( $watch['ownerUserId'] ?? 0 );
		$listing  = $this->inventory->listDocuments(
			$owner_id,
			(string) ( $watch['folderId'] ?? 'root' ),
			(string) ( $watch['driveId'] ?? '' ),
			! empty( $watch['includeSubfolders'] )
		);

		if ( is_wp_error( $listing ) ) {
			return $listing;
		}

		$excluded_folders = FolderWatchFolderExclusions::folderSet( $watch, (array) ( $listing['folders'] ?? array() ) );
		$documents        = $this->buildDocuments( $watch, $listing['documents'], $user_id, $excluded_folders );
		$folders          = $this->buildFolders( $watch, (array) ( $listing['folders'] ?? array() ), $documents, $excluded_folders );
		$parent           = $query['parent'];

		if ( '' !== $parent && ! isset( $folders['byId'][ $parent ] ) ) {
			return new WP_Error(
				'docsync_wp_folder_inventory_parent_not_found',
				__( 'That folder is not part of this watch inventory.', 'brasth-document-sync-for-google-docs' ),
				array( 'status' => 404 )
			);
		}

		$in_parent = '' === $parent ? $documents : array_values(
			array_filter(
				$documents,
				static function ( array $document ) use ( $parent ): bool {
					return $document['folderId'] === $parent;
				}
			)
		);
		$counts    = $this->countStatuses( $in_parent );
		$filtered  = '' === $query['status'] ? $in_parent : array_values(
			array_filter(
				$in_parent,
				static function ( array $document ) use ( $query ): bool {
					return $document['status'] === $query['status'];
				}
			)
		);
		$offset    = $query['offset'];

		if ( $offset > 0 && $offset >= count( $filtered ) ) {
			return $this->invalidQuery();
		}

		$page        = array_slice( $filtered, $offset, $query['limit'] );
		$next_offset = $offset + $query['limit'];
		$next_cursor = $next_offset < count( $filtered ) ? 'o' . $next_offset : null;
		$overflow    = ! empty( $listing['overflow'] );

		return array(
			'watchId'            => (string) $watch['id'],
			'folderId'           => (string) $listing['folderId'],
			'driveId'            => (string) $listing['driveId'],
			'includeSubfolders'  => ! empty( $listing['includeSubfolders'] ),
			'readOnly'           => $owner_id !== $user_id,
			'parent'             => '' === $parent ? null : $parent,
			'folders'            => $folders['nodes'],
			'documents'          => $page,
			'nextCursor'         => $next_cursor,
			'complete'           => ! $overflow && null === $next_cursor,
			'overflow'           => $overflow,
			'capped'             => $overflow,
			'scannedFolderCount' => absint( $listing['scannedFolderCount'] ?? 0 ),
			'counts'             => array(
				'loaded'   => count( $in_parent ),
				'byStatus' => $counts,
			),
		);
	}

	/**
	 * Per-Doc rows with status, reason code, and the linked post the viewer may see.
	 *
	 * `excludedByFolder` marks a Doc that is Excluded because a folder above it
	 * is; it is included again by including that folder, not the Doc. `hasPost`
	 * says a WordPress post exists even when the viewer may not open it.
	 *
	 * @param array<string,mixed>            $watch            Watch record.
	 * @param array<int,array<string,mixed>> $documents        Inventory Docs.
	 * @param int                            $user_id          Viewer.
	 * @param array<string,bool>             $excluded_folders Excluded folder IDs, descendants included.
	 * @return array<int,array<string,mixed>>
	 */
	private function buildDocuments( array $watch, array $documents, int $user_id, array $excluded_folders = array() ): array {
		$file_ids = array();

		foreach ( $documents as $document ) {
			if ( is_array( $document ) && isset( $document['fileId'] ) ) {
				$file_ids[] = (string) $document['fileId'];
			}
		}

		$linked   = $this->sources->findPostIdsByGoogleFileIds( $file_ids );
		$excluded = array_fill_keys( array_map( 'strval', (array) ( $watch['excludedFileIds'] ?? array() ) ), true );
		$pending  = array_fill_keys( array_map( 'strval', (array) ( $watch['pendingFileIds'] ?? array() ) ), true );
		$failed   = array();

		foreach ( (array) ( $watch['failed'] ?? array() ) as $entry ) {
			if ( is_array( $entry ) && isset( $entry['fileId'] ) ) {
				$failed[ (string) $entry['fileId'] ] = (string) ( $entry['code'] ?? '' );
			}
		}

		$rows = array();

		foreach ( $documents as $document ) {
			if ( ! is_array( $document ) || ! isset( $document['fileId'] ) ) {
				continue;
			}

			$file_id = (string) $document['fileId'];
			$post_id = $linked[ $file_id ] ?? 0;
			$folder  = (string) ( $document['parentFolderId'] ?? $watch['folderId'] ?? '' );
			$by_tree = isset( $excluded_folders[ $folder ] );

			if ( $by_tree ) {
				$excluded[ $file_id ] = true;
			}

			$row = array(
				'fileId'           => $file_id,
				'folderId'         => $folder,
				'folderPath'       => (string) ( $document['folderPath'] ?? '' ),
				'name'             => (string) ( $document['name'] ?? '' ),
				'modifiedTime'     => (string) ( $document['modifiedTime'] ?? '' ),
				'webViewLink'      => (string) ( $document['webViewLink'] ?? '' ),
				// A Doc excluded through its folder is not acted on one by one.
				'selectable'       => false !== ( $document['selectable'] ?? true ) && ! $by_tree,
				'status'           => SourceDisplayStatus::LINKED,
				'reasonCode'       => null,
				'postId'           => null,
				'postTitle'        => null,
				'postStatus'       => null,
				'postLink'         => null,
				'editUrl'          => null,
				'lastSyncedAt'     => null,
				'member'           => false,
				'hasPost'          => $post_id > 0,
				'excludedByFolder' => $by_tree,
			);

			$state = $this->documentState( $watch, $row, $post_id, $excluded, $pending, $failed, $user_id );

			$row['status']     = $state['status'];
			$row['reasonCode'] = $state['reasonCode'];

			if ( $post_id > 0 ) {
				$row = $this->withPost( $row, $post_id, (string) $watch['id'], $user_id );
			}

			$rows[] = $row;
		}

		return $rows;
	}

	/**
	 * Display state for one Doc.
	 *
	 * Excluded wins. A linked Doc uses its source state, and is Changed when
	 * Drive's modified time is newer than the synced one. An unlinked Doc is
	 * Error when its import failed or it cannot be downloaded, Paused when the
	 * owner cannot sync or the watch is paused, Syncing while queued, and
	 * Changed when it appeared after the last scan.
	 *
	 * @param array<string,mixed>  $watch    Watch record.
	 * @param array<string,mixed>  $row      Doc row.
	 * @param int                  $post_id  Linked post ID or 0.
	 * @param array<string,bool>   $excluded Excluded set.
	 * @param array<string,bool>   $pending  Pending set.
	 * @param array<string,string> $failed   Failed file ID => error code.
	 * @param int                  $user_id  Viewer.
	 * @return array{status:string,reasonCode:?string}
	 */
	private function documentState( array $watch, array $row, int $post_id, array $excluded, array $pending, array $failed, int $user_id ): array {
		$file_id  = (string) $row['fileId'];
		$owner_id = absint( $watch['ownerUserId'] ?? 0 );

		if ( isset( $excluded[ $file_id ] ) ) {
			return array(
				'status'     => SourceDisplayStatus::EXCLUDED,
				'reasonCode' => null,
			);
		}

		if ( $post_id > 0 ) {
			$source = $this->sources->getSource( $post_id );

			if ( null !== $source ) {
				$state = $this->display_status->classify(
					(string) ( $source['sync_status'] ?? '' ),
					(string) ( $source['last_synced_at'] ?? '' ),
					(string) ( $source['sync_error_code'] ?? '' ),
					absint( $source['sync_owner_user_id'] ?? 0 ),
					$user_id,
					SourceDisplayStatus::isNewerModifiedTime( (string) $row['modifiedTime'], (string) ( $source['google_modified_time'] ?? '' ) )
				);

				return array(
					'status'     => $state['displayStatus'],
					'reasonCode' => $state['reasonCode'],
				);
			}
		}

		if ( isset( $failed[ $file_id ] ) ) {
			return array(
				'status'     => SourceDisplayStatus::ERROR,
				'reasonCode' => SourceDisplayStatus::reasonForErrorCode( $failed[ $file_id ] ),
			);
		}

		if ( ! $row['selectable'] ) {
			return array(
				'status'     => SourceDisplayStatus::ERROR,
				'reasonCode' => SourceDisplayStatus::REASON_PERMISSION_DENIED,
			);
		}

		if ( ! $this->display_status->ownerCanSync( $owner_id ) ) {
			return array(
				'status'     => SourceDisplayStatus::PAUSED,
				'reasonCode' => $owner_id === $user_id ? SourceDisplayStatus::REASON_AUTH_REQUIRED : SourceDisplayStatus::REASON_OWNER_DISCONNECTED,
			);
		}

		if ( 'paused' === (string) ( $watch['status'] ?? '' ) ) {
			return array(
				'status'     => SourceDisplayStatus::PAUSED,
				'reasonCode' => null,
			);
		}

		return array(
			'status'     => isset( $pending[ $file_id ] ) ? SourceDisplayStatus::SYNCING : SourceDisplayStatus::CHANGED,
			'reasonCode' => null,
		);
	}

	/**
	 * Add linked-post fields; title and links only when the viewer may edit the post.
	 *
	 * `lastSyncedAt` is set only after a successful sync, because an error also
	 * stamps the stored time.
	 *
	 * @param array<string,mixed> $row      Doc row.
	 * @param int                 $post_id  Linked post ID.
	 * @param string              $watch_id Watch ID.
	 * @param int                 $user_id  Viewer.
	 * @return array<string,mixed>
	 */
	private function withPost( array $row, int $post_id, string $watch_id, int $user_id ): array {
		$source = $this->sources->getSource( $post_id );
		$post   = get_post( $post_id );

		if ( null === $source || ! $post instanceof WP_Post ) {
			return $row;
		}

		$row['member'] = sanitize_key( (string) ( $source['folder_watch_id'] ?? '' ) ) === sanitize_key( $watch_id );

		if ( in_array( (string) ( $source['sync_status'] ?? '' ), array( SyncService::STATUS_SYNCED, SyncService::STATUS_SKIPPED ), true ) ) {
			$row['lastSyncedAt'] = $this->isoTime( (string) ( $source['last_synced_at'] ?? '' ) );
		}

		if ( ! $this->sources->userCanSyncPost( $post_id, $user_id ) ) {
			return $row;
		}

		$edit_link = get_edit_post_link( $post_id, 'raw' );
		$view_link = is_post_publicly_viewable( $post ) ? get_permalink( $post ) : false;

		$row['postId']     = $post_id;
		$row['postTitle']  = html_entity_decode( get_the_title( $post ), ENT_QUOTES, 'UTF-8' );
		$row['postStatus'] = $post->post_status;
		$row['postLink']   = is_string( $view_link ) ? esc_url_raw( $view_link ) : null;
		$row['editUrl']    = is_string( $edit_link ) ? esc_url_raw( $edit_link ) : null;

		return $row;
	}

	/**
	 * Folder nodes with direct and subtree counts of loaded Docs.
	 *
	 * `postCount` counts subtree Docs that have a WordPress post. `modifiedTime`
	 * is Drive's time for a child folder and null for the watched folder, which
	 * the walk does not fetch. `excluded` covers the folder and its descendants.
	 *
	 * @param array<string,mixed>            $watch            Watch record.
	 * @param array<int,mixed>               $nodes            Walked folder nodes.
	 * @param array<int,array<string,mixed>> $documents        Doc rows.
	 * @param array<string,bool>             $excluded_folders Excluded folder IDs, descendants included.
	 * @return array{nodes:array<int,array<string,mixed>>,byId:array<string,int>}
	 */
	private function buildFolders( array $watch, array $nodes, array $documents, array $excluded_folders = array() ): array {
		$folders = array();
		$by_id   = array();

		foreach ( $nodes as $node ) {
			if ( ! is_array( $node ) || ! isset( $node['id'] ) ) {
				continue;
			}

			$id = (string) $node['id'];

			if ( isset( $by_id[ $id ] ) ) {
				continue;
			}

			$by_id[ $id ] = count( $folders );
			$folders[]    = array(
				'id'                 => $id,
				'parentId'           => null === ( $node['parentId'] ?? null ) ? null : (string) $node['parentId'],
				'name'               => null === ( $node['parentId'] ?? null ) ? (string) ( $watch['folderName'] ?? '' ) : (string) ( $node['name'] ?? '' ),
				'depth'              => absint( $node['depth'] ?? 0 ),
				'documentCount'      => 0,
				'totalDocumentCount' => 0,
				'syncedCount'        => 0,
				'postCount'          => 0,
				'modifiedTime'       => '' === (string) ( $node['modifiedTime'] ?? '' ) ? null : (string) $node['modifiedTime'],
				'excluded'           => isset( $excluded_folders[ $id ] ),
			);
		}

		foreach ( $documents as $document ) {
			$folder_id = (string) $document['folderId'];

			if ( isset( $by_id[ $folder_id ] ) ) {
				++$folders[ $by_id[ $folder_id ] ]['documentCount'];
			}

			// Walk up the parent chain once per Doc; depth is capped at three.
			for ( $guard = 0; isset( $by_id[ $folder_id ] ) && $guard <= DriveFolderInventory::MAX_DEPTH; ++$guard ) {
				$index = $by_id[ $folder_id ];
				++$folders[ $index ]['totalDocumentCount'];

				if ( SourceDisplayStatus::SYNCED === $document['status'] ) {
					++$folders[ $index ]['syncedCount'];
				}

				if ( ! empty( $document['hasPost'] ) ) {
					++$folders[ $index ]['postCount'];
				}

				$folder_id = (string) ( $folders[ $index ]['parentId'] ?? '' );
			}
		}

		return array(
			'nodes' => $folders,
			'byId'  => $by_id,
		);
	}

	/**
	 * Count loaded Docs per display state; every state key is present.
	 *
	 * @param array<int,array<string,mixed>> $documents Doc rows.
	 * @return array<string,int>
	 */
	private function countStatuses( array $documents ): array {
		$counts = array_fill_keys( SourceDisplayStatus::STATUSES, 0 );

		foreach ( $documents as $document ) {
			if ( isset( $counts[ $document['status'] ] ) ) {
				++$counts[ $document['status'] ];
			}
		}

		return $counts;
	}

	/**
	 * Validate query parameters; unknown or malformed values are rejected.
	 *
	 * @param array<string,mixed> $params Raw parameters.
	 * @return array{parent:string,offset:int,limit:int,status:string}|WP_Error
	 */
	private function parseQuery( array $params ): array|WP_Error {
		foreach ( array_keys( $params ) as $name ) {
			$name = (string) $name;

			if ( ! in_array( $name, self::ALLOWED_PARAMS, true ) && ! in_array( $name, self::ROUTE_ARGUMENTS, true ) && ! str_starts_with( $name, self::IGNORED_PREFIX ) ) {
				return $this->invalidQuery();
			}
		}

		$parent = $params['parent'] ?? '';
		$cursor = $params['cursor'] ?? '';
		$limit  = $params['limit'] ?? (string) self::DEFAULT_LIMIT;
		$status = $params['status'] ?? '';

		if ( ! is_string( $parent ) || ! is_string( $cursor ) || ! ( is_string( $limit ) || is_int( $limit ) ) || ! is_string( $status ) ) {
			return $this->invalidQuery();
		}

		if ( '' !== $parent && 1 !== preg_match( self::FOLDER_PATTERN, $parent ) ) {
			return $this->invalidQuery();
		}

		if ( '' !== $status && ! in_array( $status, SourceDisplayStatus::STATUSES, true ) ) {
			return $this->invalidQuery();
		}

		$limit = (string) $limit;

		if ( 1 !== preg_match( '/^[0-9]{1,3}$/', $limit ) || (int) $limit < 1 || (int) $limit > self::MAX_LIMIT ) {
			return $this->invalidQuery();
		}

		$offset = 0;

		if ( '' !== $cursor ) {
			if ( 1 !== preg_match( self::CURSOR_PATTERN, $cursor, $matches ) || (int) $matches[1] < 1 ) {
				return $this->invalidQuery();
			}

			$offset = (int) $matches[1];
		}

		return array(
			'parent' => $parent,
			'offset' => $offset,
			'limit'  => (int) $limit,
			'status' => $status,
		);
	}

	/**
	 * Convert a stored UTC mysql time to RFC 3339, or null when unknown.
	 *
	 * @param string $mysql_utc Stored time.
	 */
	private function isoTime( string $mysql_utc ): ?string {
		if ( '' === $mysql_utc ) {
			return null;
		}

		$timestamp = strtotime( $mysql_utc . ' UTC' );

		return false === $timestamp ? null : gmdate( 'Y-m-d\TH:i:s\Z', $timestamp );
	}

	/**
	 * Error for an unknown or out-of-range inventory query.
	 */
	private function invalidQuery(): WP_Error {
		return new WP_Error(
			'docsync_wp_folder_inventory_invalid_query',
			__( 'Brasth Document Sync received an unsupported folder inventory query.', 'brasth-document-sync-for-google-docs' ),
			array( 'status' => 400 )
		);
	}
}

<?php
/**
 * Retry, sync, or exclude explicitly selected Docs of one folder watch.
 *
 * @package DocSyncWP
 */

declare(strict_types=1);

namespace DocSyncWP\Sync;

use DocSyncWP\Cron\SyncCron;
use DocSyncWP\Google\DriveFolderInventory;
use DocSyncWP\Rest\RestPermissions;
use WP_Error;

defined( 'ABSPATH' ) || exit;

/**
 * Applies one action to loaded file IDs and reports a per-item outcome.
 *
 * Only the watch owner may act. Items are the explicit IDs the caller loaded;
 * there is no select-all, so an incomplete inventory never widens a request.
 * Repeating a request leaves state unchanged and reports `skipped`.
 */
final class FolderWatchSelectedActions {
	public const ACTION_RETRY   = 'retry';
	public const ACTION_SYNC    = 'sync';
	public const ACTION_EXCLUDE = 'exclude';
	public const ACTIONS        = array( self::ACTION_RETRY, self::ACTION_SYNC, self::ACTION_EXCLUDE );

	public const OUTCOME_OK        = 'ok';
	public const OUTCOME_SKIPPED   = 'skipped';
	public const OUTCOME_FAILED    = 'failed';
	public const OUTCOME_FORBIDDEN = 'forbidden';
	public const OUTCOME_NOT_FOUND = 'notFound';
	public const OUTCOMES          = array( self::OUTCOME_OK, self::OUTCOME_SKIPPED, self::OUTCOME_FAILED, self::OUTCOME_FORBIDDEN, self::OUTCOME_NOT_FOUND );

	public const REASON_ALREADY_QUEUED   = 'already_queued';
	public const REASON_ALREADY_EXCLUDED = 'already_excluded';
	public const REASON_EXCLUDED         = 'excluded';
	public const REASON_NOT_FAILED       = 'not_failed';
	public const REASON_NOT_OWNER        = 'not_owner';

	public const MAX_SELECTED = DriveFolderInventory::MAX_DOCUMENTS;

	private const FILE_ID_PATTERN = '/^[A-Za-z0-9_-]{1,200}$/';

	/**
	 * Folder watch service.
	 *
	 * @var FolderWatchService
	 */
	private FolderWatchService $service;

	/**
	 * Watch repository.
	 *
	 * @var FolderWatchRepository
	 */
	private FolderWatchRepository $watches;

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
	 * Sync service.
	 *
	 * @var SyncService
	 */
	private SyncService $sync_service;

	/**
	 * Pending-list math.
	 *
	 * @var FolderWatchReconciler
	 */
	private FolderWatchReconciler $reconciler;

	/**
	 * Constructor.
	 *
	 * @param FolderWatchService    $service      Folder watch service.
	 * @param FolderWatchRepository $watches      Watch repository.
	 * @param DriveFolderInventory  $inventory    Folder inventory.
	 * @param SourceRepository      $sources      Source repository.
	 * @param SyncService           $sync_service Sync service.
	 */
	public function __construct(
		FolderWatchService $service,
		FolderWatchRepository $watches,
		DriveFolderInventory $inventory,
		SourceRepository $sources,
		SyncService $sync_service
	) {
		$this->service      = $service;
		$this->watches      = $watches;
		$this->inventory    = $inventory;
		$this->sources      = $sources;
		$this->sync_service = $sync_service;
		$this->reconciler   = new FolderWatchReconciler();
	}

	/**
	 * Run one action over explicitly selected file IDs.
	 *
	 * @param string $action       retry, sync, or exclude.
	 * @param string $watch_id     Watch ID.
	 * @param int    $user_id      Acting user ID.
	 * @param mixed  $selected_ids Raw `selectedIds`.
	 * @return array{results:array<int,array{fileId:string,outcome:string,reasonCode?:string,postId?:int}>,counts:array<string,int>}|WP_Error
	 */
	public function run( string $action, string $watch_id, int $user_id, mixed $selected_ids ): array|WP_Error {
		if ( ! in_array( $action, self::ACTIONS, true ) ) {
			return $this->invalidSelection();
		}

		$ids = $this->parseSelectedIds( $selected_ids );

		if ( is_wp_error( $ids ) ) {
			return $ids;
		}

		$watch = $this->watches->get( $watch_id );

		if ( null === $watch ) {
			return new WP_Error(
				'docsync_wp_folder_watch_not_found',
				__( 'Brasth Document Sync could not find that folder watch.', 'brasth-document-sync-for-google-docs' ),
				array( 'status' => 404 )
			);
		}

		if ( absint( $watch['ownerUserId'] ?? 0 ) !== $user_id || ! RestPermissions::userCanUsePostType( $user_id, (string) ( $watch['postType'] ?? 'post' ) ) ) {
			return new WP_Error(
				'docsync_wp_folder_watch_owner_required',
				__( 'Only the person who watches this folder can change its Docs.', 'brasth-document-sync-for-google-docs' ),
				array( 'status' => 403 )
			);
		}

		$outcome = $this->service->withLock(
			(string) $watch['id'],
			function () use ( $action, $watch, $user_id, $ids ) {
				return $this->applyLocked( $action, (string) $watch['id'], $user_id, $ids );
			}
		);

		if ( is_wp_error( $outcome ) ) {
			return $outcome;
		}

		$saved = $this->watches->get( (string) $watch['id'] );

		if ( is_array( $saved ) ) {
			$this->service->queueImportFor( $saved );
		}

		if ( $outcome['spawn'] ) {
			SyncCron::spawnScheduledSyncs();
		}

		return array(
			'results' => $outcome['results'],
			'counts'  => $this->countOutcomes( $outcome['results'] ),
		);
	}

	/**
	 * Apply the action while the watch lock is held, re-reading the record first.
	 *
	 * @param string            $action   Action.
	 * @param string            $watch_id Watch ID.
	 * @param int               $user_id  Owner user ID.
	 * @param array<int,string> $ids      Selected IDs.
	 * @return array{results:array<int,array<string,mixed>>,spawn:bool}|WP_Error
	 */
	private function applyLocked( string $action, string $watch_id, int $user_id, array $ids ): array|WP_Error {
		$watch = $this->watches->get( $watch_id );

		if ( null === $watch ) {
			return new WP_Error(
				'docsync_wp_folder_watch_not_found',
				__( 'Brasth Document Sync could not find that folder watch.', 'brasth-document-sync-for-google-docs' ),
				array( 'status' => 404 )
			);
		}

		$known   = $this->classifySelection( $watch, $ids );
		$results = array();
		$spawn   = false;
		$requeue = array();
		$exclude = array();

		foreach ( $ids as $file_id ) {
			$item = $known[ $file_id ];

			if ( null !== $item['error'] ) {
				$results[] = $this->result( $file_id, self::OUTCOME_FAILED, $item['error'] );
				continue;
			}

			if ( ! $item['inFolder'] ) {
				$results[] = $this->result( $file_id, self::OUTCOME_NOT_FOUND );
				continue;
			}

			if ( self::ACTION_EXCLUDE === $action ) {
				if ( $item['excluded'] ) {
					$results[] = $this->result( $file_id, self::OUTCOME_SKIPPED, self::REASON_ALREADY_EXCLUDED );
					continue;
				}

				$exclude[] = $file_id;
				$results[] = $this->result( $file_id, self::OUTCOME_OK, null, $item['postId'] );
				continue;
			}

			if ( $item['excluded'] ) {
				$results[] = $this->result( $file_id, self::OUTCOME_SKIPPED, self::REASON_EXCLUDED );
				continue;
			}

			if ( $item['postId'] > 0 ) {
				$queued    = $this->queueLinkedSync( $action, $item['postId'], $user_id );
				$results[] = $this->result( $file_id, $queued['outcome'], $queued['reasonCode'], $item['postId'] );
				$spawn     = $spawn || self::OUTCOME_OK === $queued['outcome'];
				continue;
			}

			if ( $item['pending'] ) {
				$results[] = $this->result( $file_id, self::OUTCOME_SKIPPED, self::REASON_ALREADY_QUEUED );
				continue;
			}

			$requeue[] = $file_id;
			$results[] = $this->result( $file_id, self::OUTCOME_OK );
		}

		if ( array() !== $requeue || array() !== $exclude ) {
			$saved = $this->saveSelection( $watch, $requeue, $exclude );

			if ( is_wp_error( $saved ) ) {
				return $saved;
			}
		}

		return array(
			'results' => $results,
			'spawn'   => $spawn,
		);
	}

	/**
	 * Classify each selected ID against the watch record, linked posts, and (only
	 * when needed) the owner's current folder inventory.
	 *
	 * @param array<string,mixed> $watch Watch record.
	 * @param array<int,string>   $ids   Selected IDs.
	 * @return array<string,array{inFolder:bool,excluded:bool,pending:bool,postId:int,error:?string}>
	 */
	private function classifySelection( array $watch, array $ids ): array {
		$watch_id = sanitize_key( (string) $watch['id'] );
		$excluded = array_fill_keys( array_map( 'strval', (array) ( $watch['excludedFileIds'] ?? array() ) ), true );
		$pending  = array_fill_keys( array_map( 'strval', (array) ( $watch['pendingFileIds'] ?? array() ) ), true );
		$failed   = array();

		foreach ( (array) ( $watch['failed'] ?? array() ) as $entry ) {
			if ( is_array( $entry ) && isset( $entry['fileId'] ) ) {
				$failed[ (string) $entry['fileId'] ] = true;
			}
		}

		$linked  = $this->sources->findPostIdsByGoogleFileIds( $ids );
		$items   = array();
		$unknown = array();

		foreach ( $ids as $file_id ) {
			$post_id = $linked[ $file_id ] ?? 0;
			$member  = $post_id > 0 && sanitize_key( (string) get_post_meta( $post_id, SourceRepository::META_FOLDER_WATCH_ID, true ) ) === $watch_id;
			$known   = isset( $excluded[ $file_id ] ) || isset( $pending[ $file_id ] ) || isset( $failed[ $file_id ] ) || $member;

			$items[ $file_id ] = array(
				'inFolder' => $known,
				'excluded' => isset( $excluded[ $file_id ] ),
				'pending'  => isset( $pending[ $file_id ] ),
				'postId'   => $post_id,
				'error'    => null,
			);

			if ( ! $known ) {
				$unknown[] = $file_id;
			}
		}

		// Folder exclusions can only be resolved against the walked tree, so they always need the listing.
		if ( array() === $unknown && array() === (array) ( $watch['excludedFolderIds'] ?? array() ) ) {
			return $items;
		}

		$listing = $this->inventory->listDocuments(
			absint( $watch['ownerUserId'] ?? 0 ),
			(string) ( $watch['folderId'] ?? 'root' ),
			(string) ( $watch['driveId'] ?? '' ),
			! empty( $watch['includeSubfolders'] )
		);

		if ( is_wp_error( $listing ) ) {
			$reason = SourceDisplayStatus::reasonForErrorCode( (string) $listing->get_error_code() );

			foreach ( $unknown as $file_id ) {
				$items[ $file_id ]['error'] = $reason;
			}

			return $items;
		}

		$in_folder = array();

		foreach ( (array) ( $listing['documents'] ?? array() ) as $document ) {
			if ( is_array( $document ) && isset( $document['fileId'] ) ) {
				$in_folder[ (string) $document['fileId'] ] = true;
			}
		}

		foreach ( $unknown as $file_id ) {
			$items[ $file_id ]['inFolder'] = isset( $in_folder[ $file_id ] );
		}

		// A Doc under an excluded folder is excluded, whatever the per-Doc lists say.
		foreach ( FolderWatchFolderExclusions::fileIds( $watch, $listing ) as $file_id ) {
			if ( isset( $items[ $file_id ] ) ) {
				$items[ $file_id ]['excluded'] = true;
			}
		}

		return $items;
	}

	/**
	 * Queue a background sync for a linked post the owner may sync.
	 *
	 * Retry acts only on posts whose last sync failed; sync acts on any post
	 * that is not already queued. Another user's source is never taken over.
	 *
	 * @param string $action  retry or sync.
	 * @param int    $post_id Linked post ID.
	 * @param int    $user_id Owner user ID.
	 * @return array{outcome:string,reasonCode:?string}
	 */
	private function queueLinkedSync( string $action, int $post_id, int $user_id ): array {
		$source = $this->sources->getSource( $post_id );

		if ( null === $source || ! $this->sources->userCanSyncPost( $post_id, $user_id ) ) {
			return array(
				'outcome'    => self::OUTCOME_FORBIDDEN,
				'reasonCode' => SourceDisplayStatus::REASON_PERMISSION_DENIED,
			);
		}

		$owner = absint( $source['sync_owner_user_id'] ?? 0 );

		if ( $owner > 0 && $owner !== $user_id ) {
			return array(
				'outcome'    => self::OUTCOME_FORBIDDEN,
				'reasonCode' => self::REASON_NOT_OWNER,
			);
		}

		$status = (string) ( $source['sync_status'] ?? '' );

		if ( self::ACTION_RETRY === $action && SyncService::STATUS_ERROR !== $status && SyncService::STATUS_SYNCING !== $status ) {
			return array(
				'outcome'    => self::OUTCOME_SKIPPED,
				'reasonCode' => self::REASON_NOT_FAILED,
			);
		}

		$has_event = SyncCron::hasScheduledSourceSync( $post_id, $user_id );
		$queued    = $this->sync_service->markSyncQueued( $post_id, $user_id, $has_event );

		if ( is_wp_error( $queued ) ) {
			return array(
				'outcome'    => self::OUTCOME_FAILED,
				'reasonCode' => SourceDisplayStatus::reasonForErrorCode( (string) $queued->get_error_code() ),
			);
		}

		if ( ! empty( $queued['alreadyQueued'] ) ) {
			return array(
				'outcome'    => self::OUTCOME_SKIPPED,
				'reasonCode' => self::REASON_ALREADY_QUEUED,
			);
		}

		$scheduled = SyncCron::scheduleSourceSync( $post_id, $user_id, false );

		if ( is_wp_error( $scheduled ) ) {
			$this->sync_service->markSyncError( $post_id, $scheduled );

			return array(
				'outcome'    => self::OUTCOME_FAILED,
				'reasonCode' => SourceDisplayStatus::reasonForErrorCode( (string) $scheduled->get_error_code() ),
			);
		}

		return array(
			'outcome'    => self::OUTCOME_OK,
			'reasonCode' => null,
		);
	}

	/**
	 * Persist re-queued and excluded IDs on the watch record.
	 *
	 * @param array<string,mixed> $watch   Watch record.
	 * @param array<int,string>   $requeue IDs to import.
	 * @param array<int,string>   $exclude IDs to exclude.
	 * @return true|WP_Error
	 */
	private function saveSelection( array $watch, array $requeue, array $exclude ): bool|WP_Error {
		$pending  = array_values( (array) ( $watch['pendingFileIds'] ?? array() ) );
		$failed   = array_values( (array) ( $watch['failed'] ?? array() ) );
		$excluded = array_values( (array) ( $watch['excludedFileIds'] ?? array() ) );

		if ( array() !== $exclude ) {
			$next     = $this->reconciler->excludeSelected( $pending, $failed, $excluded, $exclude );
			$pending  = $next['pending'];
			$failed   = $next['failed'];
			$excluded = $next['excluded'];
			$total    = max( 0, absint( $watch['totalCount'] ?? 0 ) - count( $next['added'] ) );

			$watch['totalCount']    = $total;
			$watch['importedCount'] = min( absint( $watch['importedCount'] ?? 0 ), $total );
		}

		if ( array() !== $requeue ) {
			$next    = $this->reconciler->requeueSelected( $pending, $failed, $requeue );
			$pending = $next['pending'];
			$failed  = $next['failed'];

			$watch['lastError'] = '';
		}

		$watch['pendingFileIds']  = $pending;
		$watch['failed']          = $failed;
		$watch['excludedFileIds'] = $excluded;

		if ( 'paused' !== (string) ( $watch['status'] ?? '' ) && ( array() !== $requeue || 'error' !== (string) ( $watch['status'] ?? '' ) ) ) {
			$watch['status'] = array() === $pending ? 'watching' : 'importing';
		}

		if ( ! $this->watches->save( $watch ) ) {
			return new WP_Error(
				'docsync_wp_folder_watch_not_saved',
				__( 'Brasth Document Sync could not save this folder watch.', 'brasth-document-sync-for-google-docs' ),
				array( 'status' => 500 )
			);
		}

		return true;
	}

	/**
	 * Validate `selectedIds`: 1 to 50 Drive file IDs, de-duplicated in order.
	 *
	 * @param mixed $selected_ids Raw value.
	 * @return array<int,string>|WP_Error
	 */
	private function parseSelectedIds( mixed $selected_ids ): array|WP_Error {
		if ( ! is_array( $selected_ids ) || ! array_is_list( $selected_ids ) || array() === $selected_ids || count( $selected_ids ) > self::MAX_SELECTED ) {
			return $this->invalidSelection();
		}

		$ids = array();

		foreach ( $selected_ids as $file_id ) {
			if ( ! is_string( $file_id ) || 1 !== preg_match( self::FILE_ID_PATTERN, $file_id ) ) {
				return $this->invalidSelection();
			}

			$ids[ $file_id ] = true;
		}

		return array_keys( $ids );
	}

	/**
	 * One per-item result.
	 *
	 * @param string      $file_id     File ID.
	 * @param string      $outcome     Outcome.
	 * @param string|null $reason_code Safe reason code.
	 * @param int         $post_id     Linked post ID, 0 when none.
	 * @return array<string,mixed>
	 */
	private function result( string $file_id, string $outcome, ?string $reason_code = null, int $post_id = 0 ): array {
		$result = array(
			'fileId'  => $file_id,
			'outcome' => $outcome,
		);

		if ( null !== $reason_code ) {
			$result['reasonCode'] = $reason_code;
		}

		if ( $post_id > 0 ) {
			$result['postId'] = $post_id;
		}

		return $result;
	}

	/**
	 * Count results per outcome; every outcome key is present.
	 *
	 * @param array<int,array<string,mixed>> $results Results.
	 * @return array<string,int>
	 */
	private function countOutcomes( array $results ): array {
		$counts = array_fill_keys( self::OUTCOMES, 0 );

		foreach ( $results as $result ) {
			++$counts[ (string) $result['outcome'] ];
		}

		return $counts;
	}

	/**
	 * Error for a missing, empty, oversized, or malformed selection.
	 */
	private function invalidSelection(): WP_Error {
		return new WP_Error(
			'docsync_wp_folder_selection_invalid',
			__( 'Select between 1 and 50 Google Docs from this folder.', 'brasth-document-sync-for-google-docs' ),
			array( 'status' => 400 )
		);
	}
}

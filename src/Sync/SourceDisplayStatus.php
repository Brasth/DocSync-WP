<?php
/**
 * Seven display states and safe reason codes for sources and folder Docs.
 *
 * @package DocSyncWP
 */

declare(strict_types=1);

namespace DocSyncWP\Sync;

use DocSyncWP\Auth\GoogleConnectionDirectory;
use DocSyncWP\Auth\TokenStore;

defined( 'ABSPATH' ) || exit;

/**
 * Maps stored source state to display states without contacting Google.
 *
 * The stored `syncStatus` wire enum is never changed; `displayStatus` and
 * `reasonCode` are added beside it. Reason codes come from real stored error
 * codes or the sync owner's local connection state. Raw error text is never
 * part of a reason code.
 */
final class SourceDisplayStatus {
	public const SYNCED   = 'Synced';
	public const SYNCING  = 'Syncing';
	public const CHANGED  = 'Changed';
	public const ERROR    = 'Error';
	public const LINKED   = 'Linked';
	public const PAUSED   = 'Paused';
	public const EXCLUDED = 'Excluded';

	public const STATUSES = array( self::SYNCED, self::SYNCING, self::CHANGED, self::ERROR, self::LINKED, self::PAUSED, self::EXCLUDED );

	public const REASON_AUTH_REQUIRED      = 'auth_required';
	public const REASON_OWNER_DISCONNECTED = 'owner_disconnected';
	public const REASON_PERMISSION_DENIED  = 'permission_denied';
	public const REASON_NOT_FOUND          = 'not_found';
	public const REASON_QUOTA              = 'quota';
	public const REASON_TRANSIENT          = 'transient';
	public const REASON_TOO_LARGE          = 'too_large';
	public const REASON_CONVERSION_FAILED  = 'conversion_failed';
	public const REASON_WORDPRESS_FAILED   = 'wordpress_update_failed';
	public const REASON_STALLED            = 'stalled';
	public const REASON_UNKNOWN            = 'unknown';

	public const REASON_CODES = array(
		self::REASON_AUTH_REQUIRED,
		self::REASON_OWNER_DISCONNECTED,
		self::REASON_PERMISSION_DENIED,
		self::REASON_NOT_FOUND,
		self::REASON_QUOTA,
		self::REASON_TRANSIENT,
		self::REASON_TOO_LARGE,
		self::REASON_CONVERSION_FAILED,
		self::REASON_WORDPRESS_FAILED,
		self::REASON_STALLED,
		self::REASON_UNKNOWN,
	);

	/**
	 * Stored error codes grouped by safe reason code.
	 */
	private const ERROR_REASONS = array(
		self::REASON_AUTH_REQUIRED     => array(
			'docsync_wp_not_connected',
			'docsync_wp_google_not_connected',
			'docsync_wp_google_reconnect_required',
			'docsync_wp_google_credentials_missing',
			'docsync_wp_google_write_scope_required',
		),
		self::REASON_PERMISSION_DENIED => array(
			'docsync_wp_access_denied',
			'docsync_wp_docs_api_access_denied',
			'docsync_wp_slides_access_denied',
			'docsync_wp_drive_download_blocked',
			'docsync_wp_forbidden',
		),
		self::REASON_NOT_FOUND         => array(
			'docsync_wp_google_file_not_found',
			'docsync_wp_slides_not_found',
			'docsync_wp_source_not_found',
		),
		self::REASON_QUOTA             => array(
			'docsync_wp_google_storage_quota',
		),
		self::REASON_TRANSIENT         => array(
			'docsync_wp_google_transient_failure',
			'docsync_wp_docs_api_transient_failure',
			'docsync_wp_slides_transient_failure',
		),
		self::REASON_TOO_LARGE         => array(
			'docsync_wp_export_too_large',
			'docsync_wp_slides_response_too_large',
		),
		self::REASON_CONVERSION_FAILED => array(
			'docsync_wp_google_conversion_failed',
			'docsync_wp_google_conversion_unsupported',
			'docsync_wp_bad_google_response',
			'docsync_wp_bad_docs_response',
			'docsync_wp_non_google_doc',
			'docsync_wp_unsupported_drive_item',
		),
		self::REASON_WORDPRESS_FAILED  => array(
			'docsync_wp_update_post_failed',
			'docsync_wp_partial_update_post_failed',
			'docsync_wp_create_post_failed',
		),
		self::REASON_STALLED           => array(
			'docsync_wp_sync_stalled',
		),
	);

	/**
	 * Local connection directory; without it no owner is reported disconnected.
	 *
	 * @var GoogleConnectionDirectory|null
	 */
	private ?GoogleConnectionDirectory $connections;

	/**
	 * Source repository.
	 *
	 * @var SourceRepository
	 */
	private SourceRepository $sources;

	/**
	 * Connection states by user ID, keyed to a fingerprint of the stored token record.
	 *
	 * @var array<int,array{fingerprint:string,state:string}>
	 */
	private array $owner_states = array();

	/**
	 * Constructor.
	 *
	 * @param SourceRepository               $sources     Source repository.
	 * @param GoogleConnectionDirectory|null $connections Local connection directory.
	 */
	public function __construct( SourceRepository $sources, ?GoogleConnectionDirectory $connections = null ) {
		$this->sources     = $sources;
		$this->connections = $connections;
	}

	/**
	 * Add `displayStatus`, `reasonCode`, `remoteModifiedTime`, `ownerId`, and `readOnly` to a formatted source.
	 *
	 * Existing keys are left untouched. `readOnly` is a UI hint for Everyone's
	 * rows; it does not change what legacy routes accept.
	 *
	 * @param array<string,mixed> $formatted Output of SourceRepository::formatSource().
	 * @param int                 $viewer_id Current user ID.
	 * @return array<string,mixed>
	 */
	public function decorate( array $formatted, int $viewer_id ): array {
		$post_id = absint( $formatted['postId'] ?? 0 );
		$owner   = absint( $formatted['syncOwnerUserId'] ?? 0 );
		$state   = $this->classify(
			(string) ( $formatted['syncStatus'] ?? '' ),
			(string) ( $formatted['lastSyncedAt'] ?? '' ),
			(string) ( $formatted['syncErrorCode'] ?? '' ),
			$owner,
			$viewer_id,
			$this->remoteChanged( $post_id, (string) ( $formatted['googleModifiedTime'] ?? '' ) )
		);

		$formatted['displayStatus']      = $state['displayStatus'];
		$formatted['reasonCode']         = $state['reasonCode'];
		$formatted['remoteModifiedTime'] = $post_id > 0 ? $this->sources->getRemoteModifiedTime( $post_id ) : '';
		$formatted['ownerId']            = $owner;
		$formatted['readOnly']           = $owner !== $viewer_id;

		return $formatted;
	}

	/**
	 * Display state for one stored source post.
	 *
	 * @param int $post_id   Post ID.
	 * @param int $viewer_id Current user ID.
	 * @return array{displayStatus:string,reasonCode:?string}|null
	 */
	public function forPost( int $post_id, int $viewer_id ): ?array {
		$source = $this->sources->getSource( $post_id );

		if ( null === $source ) {
			return null;
		}

		return $this->classify(
			(string) ( $source['sync_status'] ?? '' ),
			(string) ( $source['last_synced_at'] ?? '' ),
			(string) ( $source['sync_error_code'] ?? '' ),
			absint( $source['sync_owner_user_id'] ?? 0 ),
			$viewer_id,
			$this->remoteChanged( $post_id, (string) ( $source['google_modified_time'] ?? '' ) )
		);
	}

	/**
	 * Classify stored state.
	 *
	 * Order: an owner without a usable connection pauses the row (only that
	 * owner's rows); a running sync is Syncing; a stored error is Error; a
	 * successful sync is Changed when a later Drive modified time was recorded,
	 * else Synced; anything else is Linked.
	 *
	 * @param string $sync_status    Stored status enum.
	 * @param string $last_synced_at Stored last sync time.
	 * @param string $error_code     Stored error code.
	 * @param int    $owner_id       Sync owner user ID.
	 * @param int    $viewer_id      Current user ID.
	 * @param bool   $remote_changed Whether Drive reported a newer modified time.
	 * @return array{displayStatus:string,reasonCode:?string}
	 */
	public function classify( string $sync_status, string $last_synced_at, string $error_code, int $owner_id, int $viewer_id, bool $remote_changed = false ): array {
		$sync_status = sanitize_key( $sync_status );

		if ( SyncService::STATUS_SYNCING !== $sync_status && $owner_id > 0 && ! $this->ownerCanSync( $owner_id ) ) {
			return array(
				'displayStatus' => self::PAUSED,
				'reasonCode'    => $owner_id === $viewer_id ? self::REASON_AUTH_REQUIRED : self::REASON_OWNER_DISCONNECTED,
			);
		}

		if ( SyncService::STATUS_SYNCING === $sync_status ) {
			return array(
				'displayStatus' => self::SYNCING,
				'reasonCode'    => null,
			);
		}

		if ( SyncService::STATUS_ERROR === $sync_status ) {
			return array(
				'displayStatus' => self::ERROR,
				'reasonCode'    => self::reasonForErrorCode( $error_code ),
			);
		}

		if ( in_array( $sync_status, array( SyncService::STATUS_SYNCED, SyncService::STATUS_SKIPPED ), true ) && '' !== $last_synced_at ) {
			return array(
				'displayStatus' => $remote_changed ? self::CHANGED : self::SYNCED,
				'reasonCode'    => null,
			);
		}

		return array(
			'displayStatus' => self::LINKED,
			'reasonCode'    => null,
		);
	}

	/**
	 * Safe reason code for a stored error code.
	 *
	 * @param string $error_code Stored error code.
	 */
	public static function reasonForErrorCode( string $error_code ): string {
		$error_code = sanitize_key( $error_code );

		foreach ( self::ERROR_REASONS as $reason => $codes ) {
			if ( in_array( $error_code, $codes, true ) ) {
				return $reason;
			}
		}

		return self::REASON_UNKNOWN;
	}

	/**
	 * Whether the owner has a locally usable Google connection.
	 *
	 * A stored refresh token with the required scope is connected even when the
	 * access token expired. Without a directory every owner counts as connected.
	 *
	 * @param int $owner_id Owner user ID.
	 */
	public function ownerCanSync( int $owner_id ): bool {
		return GoogleConnectionDirectory::STATE_CONNECTED === $this->ownerState( $owner_id );
	}

	/**
	 * Local connection state of a user.
	 *
	 * The state is recomputed whenever the stored token record changes, so a
	 * connect or disconnect is reflected at once even in a long-lived process.
	 *
	 * @param int $owner_id Owner user ID.
	 */
	public function ownerState( int $owner_id ): string {
		if ( null === $this->connections || $owner_id <= 0 ) {
			return GoogleConnectionDirectory::STATE_CONNECTED;
		}

		$fingerprint = md5( (string) maybe_serialize( get_user_meta( $owner_id, TokenStore::META_KEY, true ) ) );

		if ( ! isset( $this->owner_states[ $owner_id ] ) || $this->owner_states[ $owner_id ]['fingerprint'] !== $fingerprint ) {
			$this->owner_states[ $owner_id ] = array(
				'fingerprint' => $fingerprint,
				'state'       => $this->connections->stateForUser( $owner_id ),
			);
		}

		return $this->owner_states[ $owner_id ]['state'];
	}

	/**
	 * Whether a scan recorded a Drive modified time newer than the last synced one.
	 *
	 * @param int    $post_id         Post ID.
	 * @param string $synced_modified Google modified time stored by the last sync.
	 */
	private function remoteChanged( int $post_id, string $synced_modified ): bool {
		if ( $post_id <= 0 ) {
			return false;
		}

		return self::isNewerModifiedTime( $this->sources->getRemoteModifiedTime( $post_id ), $synced_modified );
	}

	/**
	 * Whether a Drive RFC 3339 modified time is strictly newer than the synced one.
	 *
	 * Unknown or unparsable times never report a change.
	 *
	 * @param string $remote Drive modified time.
	 * @param string $synced Synced modified time.
	 */
	public static function isNewerModifiedTime( string $remote, string $synced ): bool {
		if ( '' === $remote || '' === $synced ) {
			return false;
		}

		$remote_time = strtotime( $remote );
		$synced_time = strtotime( $synced );

		return false !== $remote_time && false !== $synced_time && $remote_time > $synced_time;
	}
}

<?php
/**
 * Journey 3 daily-work REST contract suite.
 *
 * Covers scope filters, display states and reason codes, the additive
 * workspace and account fields, owner-scoped reconnect with catch-up, the
 * hierarchical folder inventory, selected-ID actions, stop with members, and
 * old-response compatibility. Every database write runs inside a transaction
 * that is rolled back. Cron events live in memory, Google HTTP is stubbed with
 * pre_http_request, and nothing reaches Google. Tokens are fake fixtures and
 * are never printed.
 *
 * Run:
 *   wp eval-file tests/journey-3-contracts.php --allow-root
 *
 * @package DocSyncWP
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use DocSyncWP\Auth\TokenStore;
use DocSyncWP\Auth\GoogleOAuthService;
use DocSyncWP\Cron\SyncCron;
use DocSyncWP\Import\ImportProvenanceRepository;
use DocSyncWP\Rest\RestServiceProvider;
use DocSyncWP\Security\EncryptionService;
use DocSyncWP\Settings\SettingsRepository;
use DocSyncWP\Sync\FolderWatchReconciler;
use DocSyncWP\Sync\FolderWatchRepository;
use DocSyncWP\Sync\FolderWatchService;
use DocSyncWP\Sync\SourceDisplayStatus;
use DocSyncWP\Sync\SourceRepository;

$GLOBALS['j3_pass'] = 0;
$GLOBALS['j3_fail'] = 0;

/**
 * Record one assertion.
 *
 * @param bool   $condition Result.
 * @param string $label     Label printed on failure.
 */
function j3_ok( bool $condition, string $label ): void {
	if ( $condition ) {
		++$GLOBALS['j3_pass'];
		return;
	}

	++$GLOBALS['j3_fail'];
	echo 'FAIL ' . $label . "\n";
}

/**
 * Dispatch a REST request as the current user.
 *
 * @param string              $method HTTP method.
 * @param string              $route  Route below the namespace.
 * @param array<string,mixed> $body   JSON body or null.
 * @param array<string,mixed> $query  Query parameters.
 * @param bool|string         $nonce  True for a valid nonce, false for none, or a literal value.
 */
function j3_rest( string $method, string $route, ?array $body = null, array $query = array(), bool|string $nonce = true ): WP_REST_Response {
	$request = new WP_REST_Request( $method, '/' . RestServiceProvider::NAMESPACE . $route );

	if ( true === $nonce ) {
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
	} elseif ( is_string( $nonce ) ) {
		$request->set_header( 'X-WP-Nonce', $nonce );
	}

	if ( null !== $body ) {
		$request->set_header( 'Content-Type', 'application/json' );
		$request->set_body( (string) wp_json_encode( $body ) );
	}

	if ( array() !== $query ) {
		$request->set_query_params( $query );
	}

	return rest_get_server()->dispatch( $request );
}

/**
 * Index rows by an integer key.
 *
 * @param array<int,array<string,mixed>> $rows Rows.
 * @param string                         $key  Key.
 * @return array<int,array<string,mixed>>
 */
function j3_by( array $rows, string $key ): array {
	$indexed = array();

	foreach ( $rows as $row ) {
		$indexed[ is_numeric( $row[ $key ] ?? null ) ? (int) $row[ $key ] : (string) $row[ $key ] ] = $row;
	}

	return $indexed;
}

/**
 * Raw option and token rows read from the database, bypassing caches.
 *
 * @return array<string,string>
 */
function j3_snapshot(): array {
	global $wpdb;

	$option = static function ( string $name ) use ( $wpdb ): string {
		return md5( (string) $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $name ) ) );
	};

	return array(
		'settings' => $option( SettingsRepository::OPTION_NAME ),
		'watches'  => $option( FolderWatchRepository::OPTION_NAME ),
		'cron'     => $option( 'cron' ),
		'tokens'   => md5( (string) wp_json_encode( $wpdb->get_results( $wpdb->prepare( "SELECT user_id, meta_value FROM {$wpdb->usermeta} WHERE meta_key = %s ORDER BY umeta_id", TokenStore::META_KEY ), ARRAY_N ) ) ),
		'users'    => (string) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->users} WHERE user_login LIKE 'j3\\_%'" ),
	);
}

/**
 * A Drive file fixture.
 *
 * @param string $id        File ID.
 * @param string $name      Name.
 * @param bool   $folder    Whether it is a folder.
 * @param string $modified  Modified time.
 * @param bool   $download  Whether it can be downloaded.
 * @return array<string,mixed>
 */
function j3_file( string $id, string $name, bool $folder = false, string $modified = '2026-10-01T00:00:00.000Z', bool $download = true ): array {
	return array(
		'id'           => $id,
		'name'         => $name,
		'mimeType'     => $folder ? 'application/vnd.google-apps.folder' : 'application/vnd.google-apps.document',
		'modifiedTime' => $modified,
		'version'      => '7',
		'webViewLink'  => 'https://docs.google.com/document/d/' . $id . '/edit',
		'capabilities' => array( 'canDownload' => $download ),
	);
}

$j3_before = j3_snapshot();

// Cron stays in memory for the whole run; nothing reaches the cron option and nothing is spawned.
$GLOBALS['j3_cron'] = array();
$j3_cron_key        = static function ( string $hook, array $args ): string {
	return $hook . '|' . wp_json_encode( array_values( $args ) );
};
add_filter(
	'pre_schedule_event',
	static function ( $pre, $event ) use ( $j3_cron_key ) {
		$GLOBALS['j3_cron'][ $j3_cron_key( $event->hook, (array) $event->args ) ] = $event;
		return true;
	},
	10,
	2
);
add_filter(
	'pre_get_scheduled_event',
	static function ( $pre, $hook, $args ) use ( $j3_cron_key ) {
		return $GLOBALS['j3_cron'][ $j3_cron_key( (string) $hook, (array) $args ) ] ?? false;
	},
	10,
	3
);
add_filter(
	'pre_unschedule_event',
	static function ( $pre, $timestamp, $hook, $args ) use ( $j3_cron_key ) {
		unset( $GLOBALS['j3_cron'][ $j3_cron_key( (string) $hook, (array) $args ) ] );
		return true;
	},
	10,
	4
);
add_filter(
	'pre_clear_scheduled_hook',
	static function ( $pre, $hook, $args ) use ( $j3_cron_key ) {
		$key   = $j3_cron_key( (string) $hook, (array) $args );
		$found = isset( $GLOBALS['j3_cron'][ $key ] ) ? 1 : 0;
		unset( $GLOBALS['j3_cron'][ $key ] );
		return $found;
	},
	10,
	3
);
add_filter( 'pre_get_ready_cron_jobs', static fn() => array() );

// Google HTTP stub: Drive folder listings and file metadata from fixtures; everything else fails.
$GLOBALS['j3_tree']       = array();
$GLOBALS['j3_meta']       = array();
$GLOBALS['j3_http']       = array();
$GLOBALS['j3_drive_fail'] = false;
add_filter(
	'pre_http_request',
	static function ( $pre, $args, $url ) {
		$auth                 = (string) ( $args['headers']['Authorization'] ?? '' );
		$GLOBALS['j3_http'][] = array(
			'url'  => (string) $url,
			'auth' => hash( 'sha256', $auth ),
		);
		$respond              = static function ( int $code, array $body ): array {
			return array(
				'headers'  => array( 'content-type' => 'application/json' ),
				'body'     => (string) wp_json_encode( $body ),
				'response' => array(
					'code'    => $code,
					'message' => 'stub',
				),
				'cookies'  => array(),
				'filename' => null,
			);
		};

		if ( ! str_starts_with( (string) $url, 'https://www.googleapis.com/drive/v3/files' ) ) {
			return $respond( 599, array( 'error' => array( 'code' => 599 ) ) );
		}

		if ( $GLOBALS['j3_drive_fail'] ) {
			return $respond( 403, array( 'error' => array( 'code' => 403 ) ) );
		}

		$query = array();
		wp_parse_str( (string) wp_parse_url( (string) $url, PHP_URL_QUERY ), $query );

		if ( str_starts_with( (string) $url, 'https://www.googleapis.com/drive/v3/files?' ) ) {
			$folder = preg_match( "/'([^']+)' in parents/", (string) ( $query['q'] ?? '' ), $match ) ? $match[1] : '';

			return $respond( 200, array( 'files' => array_values( $GLOBALS['j3_tree'][ $folder ] ?? array() ) ) );
		}

		$file_id = rawurldecode( (string) preg_replace( '#^https://www\.googleapis\.com/drive/v3/files/([^?]+).*$#', '$1', (string) $url ) );

		return isset( $GLOBALS['j3_meta'][ $file_id ] )
			? $respond( 200, $GLOBALS['j3_meta'][ $file_id ] )
			: $respond( 404, array( 'error' => array( 'code' => 404 ) ) );
	},
	10,
	3
);

global $wpdb;
$wpdb->query( 'START TRANSACTION' );

try {
	$server = rest_get_server();
	$routes = $server->get_routes();
	$ns     = '/' . RestServiceProvider::NAMESPACE;

	j3_ok( isset( $routes[ $ns . '/folders/(?P<id>[a-z0-9-]+)/inventory' ] ), 'inventory route registered' );
	j3_ok( isset( $routes[ $ns . '/folders/(?P<id>[a-z0-9-]+)/items/(?P<action>retry|sync|exclude)' ] ), 'selected-action route registered' );

	$source_controller = $routes[ $ns . '/sources/(?P<postId>[\d]+)/sync' ][0]['callback'][0];
	$folder_controller = $routes[ $ns . '/folders' ][0]['callback'][0];
	$deps              = $source_controller->getDependencies();
	$sources           = $deps['sourceRepository'];
	$sync              = $deps['syncService'];
	$folder_deps       = $folder_controller->getDependencies();
	$folder_service    = $folder_deps['folderWatches'];
	$encryption        = new EncryptionService();
	$tokens            = new TokenStore( $encryption );
	$provenance        = new ImportProvenanceRepository( $sources );
	$watches           = new FolderWatchRepository();

	j3_ok( $sources instanceof SourceRepository && $folder_service instanceof FolderWatchService, 'shared services reachable' );

	// Start from an empty watch list inside the transaction (rolled back at the end).
	update_option( FolderWatchRepository::OPTION_NAME, array(), false );

	$suffix  = (string) wp_rand( 100000, 999999 );
	$user_a  = wp_insert_user( array( 'user_login' => "j3_admin_$suffix", 'user_pass' => wp_generate_password(), 'role' => 'administrator', 'user_email' => "j3a_$suffix@example.test", 'display_name' => 'J3 Admin' ) );
	$user_b  = wp_insert_user( array( 'user_login' => "j3_editor_$suffix", 'user_pass' => wp_generate_password(), 'role' => 'editor', 'user_email' => "j3b_$suffix@example.test", 'display_name' => 'J3 Editor' ) );
	$user_c  = wp_insert_user( array( 'user_login' => "j3_author_$suffix", 'user_pass' => wp_generate_password(), 'role' => 'author', 'user_email' => "j3c_$suffix@example.test" ) );
	$user_s  = wp_insert_user( array( 'user_login' => "j3_sub_$suffix", 'user_pass' => wp_generate_password(), 'role' => 'subscriber', 'user_email' => "j3s_$suffix@example.test" ) );
	$connect = static function ( int $user_id, string $access ) use ( $tokens ): void {
		$tokens->save(
			$user_id,
			array(
				'refresh_token'        => 'j3-refresh-' . $user_id,
				'access_token'         => $access,
				'expires_at'           => time() + HOUR_IN_SECONDS,
				'scope'                => GoogleOAuthService::DRIVE_READONLY_SCOPE,
				'google_account_email' => 'owner' . $user_id . '@example.test',
				'connected_at'         => '2026-10-01 08:00:00',
			)
		);
	};

	$connect( $user_a, 'j3-access-a' );
	$connect( $user_b, 'j3-access-b-1' );
	$connect( $user_c, 'j3-access-c' );

	$now     = current_time( 'mysql', true );
	$make    = static function ( int $author, string $file_id, int $owner, string $status, array $extra = array() ) use ( $sources, $now ): int {
		$post_id = wp_insert_post(
			array(
				'post_title'   => 'J3 ' . $file_id,
				'post_status'  => 'draft',
				'post_type'    => 'post',
				'post_author'  => $author,
				'post_content' => '<!-- wp:paragraph --><p>Body ' . $file_id . '</p><!-- /wp:paragraph -->',
			)
		);
		$synced  = in_array( $status, array( 'synced', 'skipped', 'error' ), true ) ? $now : '';
		$sources->saveSource(
			$post_id,
			array_merge(
				array(
					'google_file_id'       => $file_id,
					'google_doc_url'       => 'https://docs.google.com/document/d/' . $file_id . '/edit',
					'google_title'         => 'Doc ' . $file_id,
					'google_modified_time' => '2026-10-01T00:00:00.000Z',
					'google_version'       => '7',
					'last_hash'            => 'hash-' . $file_id,
					'last_synced_at'       => $synced,
					'next_sync_at'         => '2026-10-01 00:00:00',
					'sync_owner_user_id'   => $owner,
					'sync_status'          => $status,
					'sync_step'            => $status,
					'layout_preset'        => 'plain_blocks',
				),
				$extra
			)
		);

		return (int) $post_id;
	};
	$post_a1 = $make( $user_a, 'j3DocA1xxxx', $user_a, 'synced' );
	$post_a2 = $make( $user_a, 'j3DocA2xxxx', $user_a, 'error', array( 'sync_error_code' => 'docsync_wp_access_denied', 'sync_error' => 'raw provider text with access_token=leak123' ) );
	$post_b1 = $make( $user_b, 'j3DocB1xxxx', $user_b, 'synced', array( 'sync_interval' => 'daily' ) );
	$post_c1 = $make( $user_c, 'j3DocC1xxxx', $user_c, 'linked' );
	$ot_a    = wp_insert_post( array( 'post_title' => 'J3 one-time A', 'post_status' => 'draft', 'post_type' => 'post', 'post_author' => $user_a ) );
	$ot_b    = wp_insert_post( array( 'post_title' => 'J3 one-time B', 'post_status' => 'draft', 'post_type' => 'post', 'post_author' => $user_b ) );

	foreach ( array( $ot_a => $user_a, $ot_b => $user_b ) as $ot_post => $importer ) {
		$provenance->save(
			$ot_post,
			array(
				'kind'             => ImportProvenanceRepository::KIND_ONE_TIME,
				'format'           => 'pdf',
				'converter'        => 'localPdf',
				'originalName'     => 'j3.pdf',
				'importedAt'       => gmdate( 'Y-m-d\TH:i:s\Z' ),
				'importedByUserId' => $importer,
			)
		);
	}

	// Folder watch W (owner A): members, pending, failed, excluded, new, undownloadable, and a subfolder.
	$watch_id = wp_generate_uuid4();
	$member_1 = $make( $user_a, 'j3Mem0001xx', $user_a, 'error', array( 'folder_watch_id' => $watch_id, 'sync_error_code' => 'docsync_wp_google_transient_failure' ) );
	$member_2 = $make( $user_a, 'j3Mem0002xx', $user_a, 'synced', array( 'folder_watch_id' => $watch_id ) );
	$linked_b = $make( $user_b, 'j3LinkB01xx', $user_b, 'synced' );

	$GLOBALS['j3_tree']['j3Root0001x'] = array(
		j3_file( 'j3Mem0001xx', 'Member one' ),
		j3_file( 'j3Mem0002xx', 'Member two', false, '2026-10-05T00:00:00.000Z' ),
		j3_file( 'j3Pend001xx', 'Pending doc' ),
		j3_file( 'j3Fail001xx', 'Failed doc' ),
		j3_file( 'j3Excl001xx', 'Excluded doc' ),
		j3_file( 'j3New0001xx', 'New doc' ),
		j3_file( 'j3NoDl001xx', 'No download', false, '2026-10-01T00:00:00.000Z', false ),
		j3_file( 'j3Sub0001xx', 'Launch', true ),
	);
	$GLOBALS['j3_tree']['j3Sub0001xx'] = array(
		j3_file( 'j3SubDoc1xx', 'Sub doc' ),
		j3_file( 'j3LinkB01xx', 'Linked by editor' ),
	);

	$base_watch = array(
		'ownerUserId'       => $user_a,
		'driveId'           => '',
		'webViewLink'       => '',
		'includeSubfolders' => true,
		'postType'          => 'post',
		'postStatus'        => 'draft',
		'syncInterval'      => 'off',
		'layoutPreset'      => '',
		'elementorSync'     => false,
		'elementorPreset'   => '',
		'status'            => 'watching',
		'pendingFileIds'    => array(),
		'excludedFileIds'   => array(),
		'failed'            => array(),
		'importedCount'     => 0,
		'totalCount'        => 0,
		'overflow'          => false,
		'lastScanAt'        => gmdate( 'c' ),
		'lastError'         => '',
		'createdAt'         => gmdate( 'c' ),
	);
	$watches->save(
		array_merge(
			$base_watch,
			array(
				'id'              => $watch_id,
				'folderId'        => 'j3Root0001x',
				'folderName'      => 'Contoso',
				'status'          => 'importing',
				'pendingFileIds'  => array( 'j3Pend001xx' ),
				'excludedFileIds' => array( 'j3Excl001xx' ),
				'failed'          => array(
					array(
						'fileId'  => 'j3Fail001xx',
						'name'    => '',
						'code'    => 'docsync_wp_access_denied',
						'message' => 'raw',
					),
				),
				'importedCount'   => 2,
				'totalCount'      => 8,
			)
		)
	);

	// Watch W2 (owner A) with 60 Docs for the cap; watch WB (owner B).
	$big_watch = wp_generate_uuid4();
	$b_watch   = wp_generate_uuid4();

	for ( $i = 1; $i <= 60; $i++ ) {
		$GLOBALS['j3_tree']['j3Big0001x'][] = j3_file( sprintf( 'j3Big%04dxx', $i ), 'Big ' . $i );
	}

	$GLOBALS['j3_tree']['j3BFold01x'] = array( j3_file( 'j3BDoc01xxx', 'B doc' ) );
	$watches->save( array_merge( $base_watch, array( 'id' => $big_watch, 'folderId' => 'j3Big0001x', 'folderName' => 'Big' ) ) );
	$watches->save(
		array_merge(
			$base_watch,
			array(
				'id'             => $b_watch,
				'ownerUserId'    => $user_b,
				'folderId'       => 'j3BFold01x',
				'folderName'     => 'Editor folder',
				'pendingFileIds' => array(),
				'failed'         => array(
					array(
						'fileId'  => 'j3BDoc01xxx',
						'name'    => '',
						'code'    => 'docsync_wp_access_denied',
						'message' => 'raw',
					),
				),
			)
		)
	);

	$all_routes = array(
		array( 'GET', '/sources', null, array( 'scope' => 'mine' ) ),
		array( 'GET', '/content', null, array( 'scope' => 'accessible' ) ),
		array( 'GET', '/workspace', null, array() ),
		array( 'GET', '/oauth/google/account', null, array() ),
		array( 'GET', '/folders/' . $watch_id . '/inventory', null, array() ),
		array( 'POST', '/folders/' . $watch_id . '/items/retry', array( 'selectedIds' => array( 'j3Fail001xx' ) ), array() ),
		array( 'POST', '/folders/' . $watch_id . '/items/sync', array( 'selectedIds' => array( 'j3Fail001xx' ) ), array() ),
		array( 'POST', '/folders/' . $watch_id . '/items/exclude', array( 'selectedIds' => array( 'j3Fail001xx' ) ), array() ),
		array( 'DELETE', '/folders/' . $watch_id, null, array( 'members' => 'keep' ) ),
	);
	$watch_raw  = static fn() => md5( (string) wp_json_encode( $watches->all() ) );

	// 1. A role without WP edit access receives 403 on every new or changed route; logged out receives 401.
	echo "== permissions ==\n";
	$before_watches = $watch_raw();
	wp_set_current_user( $user_s );

	foreach ( $all_routes as $route ) {
		$response = j3_rest( $route[0], $route[1], $route[2], $route[3] );
		j3_ok( 403 === $response->get_status(), "subscriber 403 on {$route[0]} {$route[1]}" );
	}

	wp_set_current_user( 0 );

	foreach ( $all_routes as $route ) {
		$response = j3_rest( $route[0], $route[1], $route[2], $route[3], false );
		j3_ok( 401 === $response->get_status(), "logged out 401 on {$route[0]} {$route[1]}" );
	}

	// 2. Missing or invalid nonce is rejected on every mutating route, before the handler runs.
	wp_set_current_user( $user_a );

	foreach ( $all_routes as $route ) {
		if ( 'GET' === $route[0] ) {
			continue;
		}

		foreach ( array( false, 'not-a-nonce' ) as $nonce ) {
			$response = j3_rest( $route[0], $route[1], $route[2], $route[3], $nonce );
			j3_ok( 403 === $response->get_status() && 'docsync_wp_rest_nonce_required' === ( $response->get_data()['code'] ?? '' ), "nonce rejected on {$route[0]} {$route[1]}" );
		}
	}

	j3_ok( $before_watches === $watch_raw() && array() === $GLOBALS['j3_cron'], 'rejected requests changed nothing' );

	// 4. Listing, filtering, inventory, and account reads never queue a sync or write source state.
	echo "== read-only ==\n";
	$meta_hash = static function ( array $post_ids ): string {
		wp_cache_flush();
		$all = array();

		foreach ( $post_ids as $post_id ) {
			$all[ $post_id ] = get_post_meta( $post_id );
		}

		return md5( (string) wp_json_encode( $all ) );
	};
	$fixture_posts = array( $post_a1, $post_a2, $post_b1, $post_c1, $ot_a, $ot_b, $member_1, $member_2, $linked_b );
	$meta_before   = $meta_hash( $fixture_posts );
	$http_before   = count( $GLOBALS['j3_http'] );
	$reads         = array(
		array( '/sources', array() ),
		array( '/sources', array( 'scope' => 'mine' ) ),
		array( '/sources', array( 'scope' => 'accessible', 'status' => 'error' ) ),
		array( '/content', array() ),
		array( '/content', array( 'scope' => 'mine', 'kind' => 'oneTime' ) ),
		array( '/content', array( 'scope' => 'accessible', 'kind' => 'google' ) ),
		array( '/workspace', array() ),
		array( '/oauth/google/account', array() ),
		array( '/folders', array() ),
		array( '/folders/' . $watch_id . '/inventory', array() ),
	);

	foreach ( $reads as $read ) {
		$response = j3_rest( 'GET', $read[0], null, $read[1] );
		j3_ok( 200 === $response->get_status(), 'read 200 ' . $read[0] . ' ' . wp_json_encode( $read[1] ) );
	}

	$read_http = array_slice( $GLOBALS['j3_http'], $http_before );
	j3_ok( array() === $GLOBALS['j3_cron'], 'reads scheduled no cron event' );
	j3_ok( $meta_before === $meta_hash( $fixture_posts ), 'reads wrote no post meta' );
	j3_ok(
		array() === array_filter(
			$read_http,
			static fn( array $call ): bool => ! str_starts_with( $call['url'], 'https://www.googleapis.com/drive/v3/files?' )
		),
		'reads made only Drive folder-list requests (no export or metadata)'
	);

	// 7 and 11. Scopes partition the unchanged default listing; existing fields are unchanged.
	echo "== scopes and compatibility ==\n";
	$list_ids = static function ( array $query ): array {
		$response = j3_rest( 'GET', '/sources', null, $query + array( 'per_page' => 100, 'search' => 'j3' ) );
		return array_map( static fn( array $row ): int => (int) $row['postId'], $response->get_data()['sources'] ?? array() );
	};
	$default  = j3_rest( 'GET', '/sources', null, array( 'per_page' => 100, 'search' => 'j3' ) )->get_data();
	$mine     = $list_ids( array( 'scope' => 'mine' ) );
	$others   = $list_ids( array( 'scope' => 'accessible' ) );
	$all_ids  = array_map( static fn( array $row ): int => (int) $row['postId'], $default['sources'] );
	$expected = $sources->listSourcesPage( $sources->getEnabledPostTypes(), $user_a, 100, 1, 'j3' );

	j3_ok( array_keys( $default ) === array( 'sources', 'has_more', 'page', 'per_page' ), 'GET /sources top-level keys unchanged' );
	j3_ok( array_map( static fn( array $row ): int => (int) $row['postId'], $expected['sources'] ) === $all_ids, 'default /sources order and rows unchanged' );

	$compatible = true;

	foreach ( $default['sources'] as $index => $row ) {
		$old_shape = $expected['sources'][ $index ];
		$compatible = $compatible && array_intersect_key( $row, $old_shape ) === $old_shape && array() === array_diff( array_keys( $row ), array_keys( $old_shape ), array( 'displayStatus', 'reasonCode', 'remoteModifiedTime', 'ownerId', 'readOnly' ) );
	}

	j3_ok( $compatible, 'every existing source field unchanged; only displayStatus, reasonCode, remoteModifiedTime, ownerId, readOnly added' );
	j3_ok( array() === array_intersect( $mine, $others ), 'mine and accessible are disjoint' );
	j3_ok( count( $mine ) + count( $others ) === count( $all_ids ) || ! empty( $default['has_more'] ), 'mine plus accessible covers the default page' );
	j3_ok( in_array( $post_a1, $mine, true ) && ! in_array( $post_b1, $mine, true ) && in_array( $post_b1, $others, true ), 'admin: own source in mine, editor source in accessible' );
	j3_ok( 400 === j3_rest( 'GET', '/sources', null, array( 'scope' => 'everyone' ) )->get_status(), 'unknown source scope 400' );

	wp_set_current_user( $user_c );
	$c_others = $list_ids( array( 'scope' => 'accessible' ) );
	$c_mine   = $list_ids( array( 'scope' => 'mine' ) );
	j3_ok( array() === array_diff( $c_others, array_filter( $c_others, static fn( int $id ): bool => current_user_can( 'edit_post', $id ) ) ), 'author: accessible never returns posts the user cannot edit' );
	j3_ok( ! in_array( $post_a1, $c_others, true ) && ! in_array( $post_b1, $c_others, true ) && in_array( $post_c1, $c_mine, true ), 'author: other owners hidden, own source in mine' );
	$c_patch = j3_rest( 'PATCH', '/sources/' . $post_a1, array( 'syncInterval' => 'daily' ) );
	j3_ok( 403 === $c_patch->get_status(), 'author: mutating another user\'s post is refused' );

	wp_set_current_user( $user_b );
	$b_accessible = j3_rest( 'GET', '/sources', null, array( 'scope' => 'accessible', 'per_page' => 100, 'search' => 'j3' ) )->get_data()['sources'];
	$b_rows       = j3_by( $b_accessible, 'postId' );
	j3_ok( isset( $b_rows[ $post_a1 ] ) && true === $b_rows[ $post_a1 ]['readOnly'] && $user_a === $b_rows[ $post_a1 ]['ownerId'], 'editor: Everyone\'s rows are read-only and carry the owner' );

	// Content listing: kind filter kept, scope applied, one-time ownership from provenance.
	$content = static function ( array $query ): array {
		$data = j3_rest( 'GET', '/content', null, $query + array( 'perPage' => 100, 'search' => 'J3' ) )->get_data();
		return array( array_map( static fn( array $item ): int => (int) $item['postId'], $data['items'] ?? array() ), $data );
	};
	[ $b_onetime_mine ]   = $content( array( 'scope' => 'mine', 'kind' => 'oneTime' ) );
	[ $b_onetime_others ] = $content( array( 'scope' => 'accessible', 'kind' => 'oneTime' ) );
	[ $b_google_mine ]    = $content( array( 'scope' => 'mine', 'kind' => 'google' ) );
	[ $b_all, $b_data ]   = $content( array() );
	j3_ok( in_array( $ot_b, $b_onetime_mine, true ) && ! in_array( $ot_a, $b_onetime_mine, true ) && in_array( $ot_a, $b_onetime_others, true ), 'content scope uses the importing user for one-time rows' );
	j3_ok( in_array( $post_b1, $b_google_mine, true ) && ! in_array( $ot_b, $b_google_mine, true ), 'content kind filter still applies with a scope' );
	j3_ok( array_keys( $b_data ) === array( 'items', 'page', 'perPage', 'hasMore', 'truncated' ), 'GET /content keys unchanged' );

	$content_compatible = true;
	$listing            = $provenance->listAccessibleContent(
		$user_b,
		array(
			'page'     => 1,
			'perPage'  => 100,
			'kind'     => 'all',
			'postType' => '',
			'search'   => 'J3',
			'orderBy'  => 'modified',
			'order'    => 'desc',
		)
	);
	$content_compatible = $listing['postIds'] === $b_all;

	foreach ( $b_data['items'] as $item ) {
		$old_item = $provenance->formatContentItem( (int) $item['postId'] );
		$new_item = $item;
		unset( $new_item['ownerId'], $new_item['readOnly'] );

		if ( isset( $new_item['provenance']['source'] ) ) {
			unset( $new_item['provenance']['source']['displayStatus'], $new_item['provenance']['source']['reasonCode'], $new_item['provenance']['source']['remoteModifiedTime'], $new_item['provenance']['source']['ownerId'], $new_item['provenance']['source']['readOnly'] );
		}

		$content_compatible = $content_compatible && $old_item === $new_item;
	}

	j3_ok( $content_compatible, 'default /content rows equal the retained listing plus additive keys' );
	j3_ok( 400 === j3_rest( 'GET', '/content', null, array( 'scope' => 'all' ) )->get_status(), 'unknown content scope 400' );

	// Display states and reason codes; no raw error text in reason codes.
	echo "== display states ==\n";
	wp_set_current_user( $user_a );
	$rows = j3_by( j3_rest( 'GET', '/sources', null, array( 'per_page' => 100, 'search' => 'j3' ) )->get_data()['sources'], 'postId' );
	j3_ok( 'Synced' === $rows[ $post_a1 ]['displayStatus'] && null === $rows[ $post_a1 ]['reasonCode'] && 'synced' === $rows[ $post_a1 ]['syncStatus'], 'synced row keeps syncStatus and shows Synced' );
	j3_ok( 'Error' === $rows[ $post_a2 ]['displayStatus'] && 'permission_denied' === $rows[ $post_a2 ]['reasonCode'], 'error row maps to a safe reason code' );
	j3_ok( ! str_contains( (string) wp_json_encode( $rows ), 'leak123' ), 'token-like text never appears in source rows' );
	j3_ok( in_array( $rows[ $post_a2 ]['reasonCode'], SourceDisplayStatus::REASON_CODES, true ), 'reason code is from the documented set' );
	j3_ok( 'Linked' === $rows[ $post_c1 ]['displayStatus'], 'linked row shows Linked' );

	foreach ( $rows as $row ) {
		j3_ok( in_array( $row['displayStatus'], SourceDisplayStatus::STATUSES, true ), 'display status is one of seven for ' . $row['postId'] );
	}

	// Workspace: healthy unchanged, exact synced added, counts capped honestly.
	$workspace = j3_rest( 'GET', '/workspace' )->get_data();
	$summary   = $workspace['sourceSummary'];
	$legacy    = $sources->getAccessibleSourceSummary( $user_a );
	j3_ok( $legacy['healthy'] === $summary['healthy'] && $legacy['total'] === $summary['total'] && $legacy['attention'] === $summary['attention'] && $legacy['syncing'] === $summary['syncing'], 'workspace healthy/total/attention/syncing keep their meaning' );
	j3_ok( $summary['synced'] === $summary['byStatus']['Synced'] && array_sum( $summary['byStatus'] ) === $summary['total'], 'synced is the exact Synced count and byStatus covers every row' );
	j3_ok( $summary['mine'] + $summary['others'] === $summary['total'] && $summary['capped'] === $summary['truncated'], 'mine/others split total; capped mirrors truncated' );
	j3_ok( SourceDisplayStatus::STATUSES === array_keys( $summary['byStatus'] ), 'byStatus has all seven keys' );
	$folders_summary = $workspace['folderWatches'];
	j3_ok( isset( $folders_summary['importing'], $folders_summary['watching'], $folders_summary['attention'], $folders_summary['imported'] ), 'folder summary keeps legacy keys' );
	j3_ok( 3 === $folders_summary['watches']['total'] && 1 === $folders_summary['watches']['importing'] && 2 === $folders_summary['watches']['watching'] && 0 === $folders_summary['watches']['error'], 'watch units count watch records' );
	j3_ok( 2 === $folders_summary['documents']['failed'] && 1 === $folders_summary['documents']['pending'] && 1 === $folders_summary['documents']['excluded'] && 2 === $folders_summary['documents']['imported'], 'document units count Docs separately' );
	j3_ok( 200 === j3_rest( 'POST', '/folders/' . $big_watch . '/pause' )->get_status(), 'pause a watch' );
	$paused_summary = j3_rest( 'GET', '/workspace' )->get_data()['folderWatches'];
	j3_ok( 1 === $paused_summary['watches']['paused'] && 0 === $paused_summary['watches']['error'] && 2 === $paused_summary['documents']['failed'], 'a paused watch is not counted as failed' );
	j3_ok( 200 === j3_rest( 'POST', '/folders/' . $big_watch . '/resume' )->get_status(), 'resume the watch' );

	// Account: stored metadata only.
	$account = j3_rest( 'GET', '/oauth/google/account' )->get_data();
	j3_ok( true === $account['connected'] && 'connected' === $account['connectionState'] && isset( $account['googleAccountEmail'], $account['expiresAt'], $account['connectedAt'] ), 'account keeps legacy fields and adds connectionState' );
	j3_ok( ! str_contains( (string) wp_json_encode( $account ), 'j3-access' ) && ! str_contains( (string) wp_json_encode( $account ), 'j3-refresh' ), 'account never returns tokens' );
	$tokens->save(
		$user_a,
		array(
			'expires_at'   => time() - HOUR_IN_SECONDS,
			'scope'        => GoogleOAuthService::DRIVE_READONLY_SCOPE,
			'connected_at' => '2026-10-01 08:00:00',
		)
	);
	$account = j3_rest( 'GET', '/oauth/google/account' )->get_data();
	j3_ok( 'connected' === $account['connectionState'], 'expired access token with a refresh token is still connected, not paused' );
	$connect( $user_a, 'j3-access-a' );

	// 6. Reconnect pauses only the affected owner's sources, and the next due run catches up.
	echo "== owner-scoped reconnect ==\n";
	$tokens->delete( $user_b );
	$rows = j3_by( j3_rest( 'GET', '/sources', null, array( 'per_page' => 100, 'search' => 'j3' ) )->get_data()['sources'], 'postId' );
	j3_ok( 'Paused' === $rows[ $post_b1 ]['displayStatus'] && 'owner_disconnected' === $rows[ $post_b1 ]['reasonCode'], 'disconnected owner: their source shows Paused for others' );
	j3_ok( 'Synced' === $rows[ $post_a1 ]['displayStatus'] && 'Linked' === $rows[ $post_c1 ]['displayStatus'], 'other owners unchanged' );
	wp_set_current_user( $user_b );
	$b_mine = j3_by( j3_rest( 'GET', '/sources', null, array( 'scope' => 'mine', 'per_page' => 100, 'search' => 'j3' ) )->get_data()['sources'], 'postId' );
	j3_ok( 'Paused' === $b_mine[ $post_b1 ]['displayStatus'] && 'auth_required' === $b_mine[ $post_b1 ]['reasonCode'], 'disconnected owner sees auth_required on their own rows' );
	j3_ok( 'not_connected' === j3_rest( 'GET', '/oauth/google/account' )->get_data()['connectionState'], 'disconnected account reports not_connected' );
	wp_set_current_user( $user_a );

	// A due run while disconnected fails without dropping the schedule or the owner.
	$failed_run = $sync->syncPost( $post_b1, $user_b );
	$after_fail = $sources->getSource( $post_b1 );
	j3_ok( is_wp_error( $failed_run ) && 'docsync_wp_not_connected' === $failed_run->get_error_code(), 'run while disconnected fails with not_connected' );
	j3_ok( $user_b === $after_fail['sync_owner_user_id'] && '' !== $after_fail['next_sync_at'] && '' !== $after_fail['google_file_id'], 'schedule, owner, and link survive the disconnect' );

	$connect( $user_b, 'j3-access-b-2' );
	$rows = j3_by( j3_rest( 'GET', '/sources', null, array( 'per_page' => 100, 'search' => 'j3' ) )->get_data()['sources'], 'postId' );
	j3_ok( 'Error' === $rows[ $post_b1 ]['displayStatus'] && 'auth_required' === $rows[ $post_b1 ]['reasonCode'], 'after reconnect the row is no longer Paused; last run still reported' );

	$due     = array();
	$exclude = array();

	for ( $round = 0; $round < 100 && ! in_array( $post_b1, $due, true ); $round++ ) {
		$batch = $sources->listDueSourcePostIds( $sources->getEnabledPostTypes(), 100, (string) $after_fail['next_sync_at'], $exclude );

		if ( array() === $batch ) {
			break;
		}

		$due     = array_merge( $due, $batch );
		$exclude = array_merge( $exclude, $batch );
	}

	j3_ok( in_array( $post_b1, $due, true ), 'source is due again at its retained next_sync_at' );
	$GLOBALS['j3_meta']['j3DocB1xxxx'] = j3_file( 'j3DocB1xxxx', 'Doc j3DocB1xxxx' );
	$http_mark                         = count( $GLOBALS['j3_http'] );
	$catch_up                          = $sync->syncPost( $post_b1, (int) $sources->getSource( $post_b1 )['sync_owner_user_id'] );
	$catch_http                        = array_slice( $GLOBALS['j3_http'], $http_mark );
	j3_ok( is_array( $catch_up ) && 'skipped' === $catch_up['status'], 'due run after reconnect completes (unchanged Doc skipped)' );
	j3_ok( array() !== $catch_http && hash( 'sha256', 'Bearer j3-access-b-2' ) === $catch_http[0]['auth'], 'catch-up used the owner\'s restored connection' );
	$rows = j3_by( j3_rest( 'GET', '/sources', null, array( 'per_page' => 100, 'search' => 'j3' ) )->get_data()['sources'], 'postId' );
	j3_ok( 'Synced' === $rows[ $post_b1 ]['displayStatus'] && null === $rows[ $post_b1 ]['reasonCode'], 'row returns to Synced after catch-up' );

	// 3. Owner transfer only with explicit consent; one-time imports never gain a schedule.
	echo "== ownership transfer and one-time ==\n";
	$GLOBALS['j3_meta']['j3DocB1xxxx'] = j3_file( 'j3DocB1xxxx', 'Doc j3DocB1xxxx' );
	$relink                            = array(
		'fileId'   => 'j3DocB1xxxx',
		'target'   => array(
			'mode'   => 'existing',
			'postId' => $post_b1,
		),
		'syncMode' => 'attach_only',
	);
	$refused                           = j3_rest( 'POST', '/sources', $relink );
	j3_ok( 409 === $refused->get_status() && 'docsync_wp_source_owner_transfer_required' === $refused->get_data()['code'] && $user_b === $sources->getSource( $post_b1 )['sync_owner_user_id'], 'relink without consent refused, owner unchanged' );
	$accepted = j3_rest( 'POST', '/sources', $relink + array( 'transferOwnership' => true ) );
	j3_ok( 200 === $accepted->get_status() && $user_a === $sources->getSource( $post_b1 )['sync_owner_user_id'], 'legacy transferOwnership: true still works with consent' );

	foreach ( array( $ot_a, $ot_b ) as $ot_post ) {
		$sync_one_time = j3_rest( 'POST', '/sources/' . $ot_post . '/sync', array( 'syncMode' => 'background' ) );
		j3_ok( 404 === $sync_one_time->get_status(), 'one-time post cannot be synced' );
		j3_ok( '' === (string) get_post_meta( $ot_post, SourceRepository::META_FILE_ID, true ) && '' === (string) get_post_meta( $ot_post, SourceRepository::META_NEXT_SYNC, true ), 'one-time post has no Google link or due time' );
		j3_ok( false === wp_next_scheduled( SyncCron::SOURCE_HOOK, array( $ot_post, $user_a ) ) && false === wp_next_scheduled( SyncCron::SOURCE_HOOK, array( $ot_post, $user_b ) ), 'one-time post has no scheduled sync' );
	}

	// 8. Inventory: hierarchy, per-Doc state, paging, honest caps.
	echo "== inventory ==\n";
	$inventory = j3_rest( 'GET', '/folders/' . $watch_id . '/inventory' )->get_data();
	$docs      = j3_by( $inventory['documents'], 'fileId' );
	$nodes     = j3_by( $inventory['folders'], 'id' );
	j3_ok( true === $inventory['complete'] && false === $inventory['overflow'] && null === $inventory['nextCursor'], 'small inventory is complete' );
	j3_ok( isset( $nodes['j3Root0001x'], $nodes['j3Sub0001xx'] ) && null === $nodes['j3Root0001x']['parentId'] && 'j3Root0001x' === $nodes['j3Sub0001xx']['parentId'] && 'Contoso' === $nodes['j3Root0001x']['name'] && 'Launch' === $nodes['j3Sub0001xx']['name'], 'folder nodes carry parent ids and names' );
	j3_ok( 7 === $nodes['j3Root0001x']['documentCount'] && 9 === $nodes['j3Root0001x']['totalDocumentCount'] && 2 === $nodes['j3Sub0001xx']['documentCount'], 'direct and subtree document counts' );
	j3_ok( 'Excluded' === $docs['j3Excl001xx']['status'], 'excluded Doc' );
	j3_ok( 'Error' === $docs['j3Fail001xx']['status'] && 'permission_denied' === $docs['j3Fail001xx']['reasonCode'], 'failed import is Error with reason code' );
	j3_ok( 'Error' === $docs['j3NoDl001xx']['status'] && 'permission_denied' === $docs['j3NoDl001xx']['reasonCode'], 'no download access is Error' );
	j3_ok( 'Syncing' === $docs['j3Pend001xx']['status'], 'queued import is Syncing' );
	j3_ok( 'Changed' === $docs['j3New0001xx']['status'] && null === $docs['j3New0001xx']['postId'], 'Doc new since scan is Changed with no post' );
	j3_ok( 'Error' === $docs['j3Mem0001xx']['status'] && 'transient' === $docs['j3Mem0001xx']['reasonCode'] && $member_1 === $docs['j3Mem0001xx']['postId'] && true === $docs['j3Mem0001xx']['member'], 'member with failed sync' );
	j3_ok( 'Changed' === $docs['j3Mem0002xx']['status'] && null !== $docs['j3Mem0002xx']['lastSyncedAt'] && str_ends_with( (string) $docs['j3Mem0002xx']['lastSyncedAt'], 'Z' ) && is_string( $docs['j3Mem0002xx']['editUrl'] ), 'member edited in Drive is Changed with last sync and links' );
	j3_ok( null === $docs['j3Mem0001xx']['lastSyncedAt'], 'lastSyncedAt is unknown (null) when the last run failed' );
	j3_ok( 'j3Sub0001xx' === $docs['j3SubDoc1xx']['folderId'] && false === $docs['j3LinkB01xx']['member'], 'subfolder Doc parent and non-member link' );
	j3_ok( SourceDisplayStatus::STATUSES === array_keys( $inventory['counts']['byStatus'] ) && 9 === $inventory['counts']['loaded'], 'inventory counts cover loaded Docs' );

	$sub = j3_rest( 'GET', '/folders/' . $watch_id . '/inventory', null, array( 'parent' => 'j3Sub0001xx' ) )->get_data();
	j3_ok( 2 === count( $sub['documents'] ) && 'j3Sub0001xx' === $sub['parent'] && 2 === $sub['counts']['loaded'], 'parent filter returns direct Docs only' );
	$errors_only = j3_rest( 'GET', '/folders/' . $watch_id . '/inventory', null, array( 'status' => 'Error' ) )->get_data();
	j3_ok( 3 === count( $errors_only['documents'] ), 'status view filters Docs' );
	$page_one = j3_rest( 'GET', '/folders/' . $watch_id . '/inventory', null, array( 'limit' => '4' ) )->get_data();
	$page_two = j3_rest( 'GET', '/folders/' . $watch_id . '/inventory', null, array( 'limit' => '4', 'cursor' => (string) $page_one['nextCursor'] ) )->get_data();
	j3_ok( 4 === count( $page_one['documents'] ) && false === $page_one['complete'] && is_string( $page_one['nextCursor'] ) && 4 === count( $page_two['documents'] ) && array() === array_intersect( array_column( $page_one['documents'], 'fileId' ), array_column( $page_two['documents'], 'fileId' ) ), 'bounded paging with an opaque cursor' );

	foreach ( array( array( 'limit' => '0' ), array( 'limit' => '51' ), array( 'cursor' => 'abc' ), array( 'cursor' => 'o999' ), array( 'parent' => 'missing01' ), array( 'status' => 'healthy' ), array( 'select' => 'all' ) ) as $bad ) {
		$status = j3_rest( 'GET', '/folders/' . $watch_id . '/inventory', null, $bad )->get_status();
		j3_ok( in_array( $status, array( 400, 404 ), true ), 'bad inventory query rejected ' . wp_json_encode( $bad ) );
	}

	$big = j3_rest( 'GET', '/folders/' . $big_watch . '/inventory' )->get_data();
	j3_ok( false === $big['complete'] && true === $big['overflow'] && true === $big['capped'] && 50 === $big['counts']['loaded'] && 50 === count( $big['documents'] ), 'more than 50 Docs: complete=false and only loaded Docs are counted' );
	j3_ok( ! isset( $big['total'] ) && ! isset( $big['counts']['total'] ), 'no fabricated total when capped' );

	wp_set_current_user( $user_c );
	j3_ok( 403 === j3_rest( 'GET', '/folders/' . $watch_id . '/inventory' )->get_status(), 'non-owner author cannot read another watch inventory' );
	wp_set_current_user( $user_a );

	// 5 and 10. Selected actions: per-item outcomes, counts, idempotency, strict watch owner.
	echo "== selected actions ==\n";
	$selection = array( 'j3Fail001xx', 'j3Pend001xx', 'j3Excl001xx', 'j3Mem0001xx', 'j3Mem0002xx', 'j3Nope001xx' );
	$retry     = j3_rest( 'POST', '/folders/' . $watch_id . '/items/retry', array( 'selectedIds' => $selection ) )->get_data();
	$outcomes  = array_column( $retry['results'], 'outcome', 'fileId' );
	j3_ok( 'ok' === $outcomes['j3Fail001xx'] && 'skipped' === $outcomes['j3Pend001xx'] && 'skipped' === $outcomes['j3Excl001xx'] && 'ok' === $outcomes['j3Mem0001xx'] && 'skipped' === $outcomes['j3Mem0002xx'] && 'notFound' === $outcomes['j3Nope001xx'], 'retry per-item outcomes' );
	j3_ok(
		array(
			'ok'        => 2,
			'skipped'   => 3,
			'failed'    => 0,
			'forbidden' => 0,
			'notFound'  => 1,
		) === $retry['counts'],
		'retry counts'
	);
	$saved = $watches->get( $watch_id );
	j3_ok( array( 'j3Pend001xx', 'j3Fail001xx' ) === $saved['pendingFileIds'] && array() === $saved['failed'], 'failed Doc moved to pending once' );
	j3_ok( false !== wp_next_scheduled( SyncCron::SOURCE_HOOK, array( $member_1, $user_a ) ) && 'syncing' === $sources->getSource( $member_1 )['sync_status'], 'failed member queued for background sync' );
	j3_ok( false !== wp_next_scheduled( FolderWatchService::IMPORT_HOOK, array( $watch_id ) ), 'import tick queued for pending Docs' );

	$cron_before = $GLOBALS['j3_cron'];
	$repeat      = j3_rest( 'POST', '/folders/' . $watch_id . '/items/retry', array( 'selectedIds' => $selection ) )->get_data();
	j3_ok( 0 === $repeat['counts']['ok'] && 5 === $repeat['counts']['skipped'] && 1 === $repeat['counts']['notFound'], 'repeated retry reports skipped' );
	j3_ok( $saved === $watches->get( $watch_id ) && array_keys( $cron_before ) === array_keys( $GLOBALS['j3_cron'] ), 'repeated retry changes no state' );

	$sync_new = j3_rest( 'POST', '/folders/' . $watch_id . '/items/sync', array( 'selectedIds' => array( 'j3New0001xx', 'j3LinkB01xx', 'j3SubDoc1xx' ) ) )->get_data();
	$outcomes = array_column( $sync_new['results'], null, 'fileId' );
	j3_ok( 'ok' === $outcomes['j3New0001xx']['outcome'] && 'ok' === $outcomes['j3SubDoc1xx']['outcome'], 'sync on loaded unimported Docs queues import' );
	j3_ok( 'forbidden' === $outcomes['j3LinkB01xx']['outcome'] && 'not_owner' === $outcomes['j3LinkB01xx']['reasonCode'] && 'synced' === $sources->getSource( $linked_b )['sync_status'], 'another owner\'s linked Doc is forbidden and untouched' );

	$exclude = j3_rest( 'POST', '/folders/' . $watch_id . '/items/exclude', array( 'selectedIds' => array( 'j3New0001xx', 'j3Excl001xx' ) ) )->get_data();
	$again   = j3_rest( 'POST', '/folders/' . $watch_id . '/items/exclude', array( 'selectedIds' => array( 'j3New0001xx', 'j3Excl001xx' ) ) )->get_data();
	$saved   = $watches->get( $watch_id );
	j3_ok( 1 === $exclude['counts']['ok'] && 1 === $exclude['counts']['skipped'] && 2 === $again['counts']['skipped'], 'exclude is idempotent' );
	j3_ok( array( 'j3Excl001xx', 'j3New0001xx' ) === $saved['excludedFileIds'] && ! in_array( 'j3New0001xx', $saved['pendingFileIds'], true ), 'exclusion reuses excludedFileIds and leaves pending' );

	$GLOBALS['j3_drive_fail'] = true;
	$failing                  = j3_rest( 'POST', '/folders/' . $watch_id . '/items/sync', array( 'selectedIds' => array( 'j3Unknown1x', 'j3Pend001xx' ) ) )->get_data();
	$GLOBALS['j3_drive_fail'] = false;
	$outcomes                 = array_column( $failing['results'], null, 'fileId' );
	j3_ok( 'failed' === $outcomes['j3Unknown1x']['outcome'] && 'permission_denied' === $outcomes['j3Unknown1x']['reasonCode'] && 'skipped' === $outcomes['j3Pend001xx']['outcome'], 'partial result when Drive cannot confirm an ID' );

	foreach ( array( array(), array( 'selectedIds' => array() ), array( 'selectedIds' => 'j3Fail001xx' ), array( 'selectedIds' => array( 'bad id!' ) ), array( 'selectedIds' => array_fill( 0, 51, 'j3Fail001xx' ) ), array( 'selectedIds' => array( 'j3Fail001xx' ), 'all' => true ) ) as $bad ) {
		j3_ok( 400 === j3_rest( 'POST', '/folders/' . $watch_id . '/items/exclude', $bad )->get_status(), 'invalid selection 400 ' . substr( (string) wp_json_encode( $bad ), 0, 40 ) );
	}

	$b_before = $watches->get( $b_watch );
	$non_own  = j3_rest( 'POST', '/folders/' . $b_watch . '/items/retry', array( 'selectedIds' => array( 'j3BDoc01xxx' ) ) );
	j3_ok( 403 === $non_own->get_status() && 'docsync_wp_folder_watch_owner_required' === $non_own->get_data()['code'] && $b_before === $watches->get( $b_watch ), 'admin who is not the watch owner is refused on selected actions' );
	j3_ok( 404 === j3_rest( 'POST', '/folders/' . wp_generate_uuid4() . '/items/retry', array( 'selectedIds' => array( 'j3BDoc01xxx' ) ) )->get_status(), 'unknown watch 404' );
	$legacy_retry = j3_rest( 'POST', '/folders/' . $b_watch . '/retry' );
	j3_ok( 200 === $legacy_retry->get_status() && 1 === $legacy_retry->get_data()['pendingCount'], 'legacy /folders/{id}/retry still works for a site manager' );

	// 9. Stop with keep or detach; content, media, and revisions are preserved.
	echo "== stop members ==\n";
	$stop_watch = static function ( string $folder ) use ( $watches, $base_watch ): string {
		$id = wp_generate_uuid4();
		$watches->save( array_merge( $base_watch, array( 'id' => $id, 'folderId' => $folder, 'folderName' => 'Stop' ) ) );
		return $id;
	};
	$snapshot   = static function ( int $post_id ): array {
		wp_cache_flush();
		$post = get_post( $post_id );

		return array(
			'content'     => $post->post_content,
			'status'      => $post->post_status,
			'revisions'   => array_keys( wp_get_post_revisions( $post_id ) ),
			'attachments' => array_keys( get_children( array( 'post_parent' => $post_id, 'post_type' => 'attachment' ) ) ),
		);
	};
	$member_with_history = static function ( string $file_id, string $watch ) use ( $make, $user_a ): int {
		$post_id = $make( $user_a, $file_id, $user_a, 'synced', array( 'folder_watch_id' => $watch ) );
		wp_update_post( array( 'ID' => $post_id, 'post_content' => '<!-- wp:paragraph --><p>Second version</p><!-- /wp:paragraph -->' ) );
		wp_save_post_revision( $post_id );
		wp_insert_attachment( array( 'post_title' => 'J3 image', 'post_mime_type' => 'image/png', 'post_status' => 'inherit' ), '', $post_id );
		SyncCron::scheduleSourceSync( $post_id, $user_a, false );

		return $post_id;
	};

	$keep_watch = $stop_watch( 'j3KeepF01x' );
	$keep_post  = $member_with_history( 'j3Keep001xx', $keep_watch );
	$keep_shape = $snapshot( $keep_post );
	$keep_meta  = $sources->getSource( $keep_post );
	$kept       = j3_rest( 'DELETE', '/folders/' . $keep_watch, null, array( 'members' => 'keep' ) );
	$after      = $sources->getSource( $keep_post );
	j3_ok( 200 === $kept->get_status() && true === $kept->get_data()['deleted'] && 1 === $kept->get_data()['kept'] && 'keep' === $kept->get_data()['members'], 'stop keep response' );
	j3_ok( null === $watches->get( $keep_watch ), 'stop keep removes the watch' );
	j3_ok( '' === $after['folder_watch_id'] && $keep_meta['google_file_id'] === $after['google_file_id'] && $keep_meta['sync_owner_user_id'] === $after['sync_owner_user_id'] && $keep_meta['next_sync_at'] === $after['next_sync_at'] && $keep_meta['sync_status'] === $after['sync_status'], 'keep removes only the folder association' );
	j3_ok( false !== wp_next_scheduled( SyncCron::SOURCE_HOOK, array( $keep_post, $user_a ) ), 'keep preserves the independent source sync' );
	j3_ok( $keep_shape === $snapshot( $keep_post ) && array() !== $keep_shape['revisions'] && array() !== $keep_shape['attachments'], 'keep preserves content, media, and revisions' );

	$detach_watch = $stop_watch( 'j3DetF01xx' );
	$detach_post  = $member_with_history( 'j3Det0001xx', $detach_watch );
	$detach_shape = $snapshot( $detach_post );
	$detached     = j3_rest( 'DELETE', '/folders/' . $detach_watch, null, array( 'members' => 'detach' ) );
	j3_ok( 200 === $detached->get_status() && 1 === $detached->get_data()['detached'] && null === $watches->get( $detach_watch ), 'stop detach response' );
	j3_ok( null === $sources->getSource( $detach_post ) && '' === (string) get_post_meta( $detach_post, SourceRepository::META_FOLDER_WATCH_ID, true ) && '' === (string) get_post_meta( $detach_post, SourceRepository::META_NEXT_SYNC, true ), 'detach clears the Google link, schedule, and folder association' );
	j3_ok( false === wp_next_scheduled( SyncCron::SOURCE_HOOK, array( $detach_post, $user_a ) ), 'detach unschedules the queued source sync' );
	j3_ok( $detach_shape === $snapshot( $detach_post ), 'detach preserves content, media, and revisions' );

	j3_ok( 400 === j3_rest( 'DELETE', '/folders/' . $watch_id, null, array( 'members' => 'purge' ) )->get_status() && null !== $watches->get( $watch_id ), 'unknown members mode 400 and watch kept' );

	$legacy_watch = $stop_watch( 'j3LegF01xx' );
	$legacy_post  = $make( $user_a, 'j3Leg0001xx', $user_a, 'synced', array( 'folder_watch_id' => $legacy_watch ) );
	$legacy_del   = j3_rest( 'DELETE', '/folders/' . $legacy_watch );
	j3_ok( 200 === $legacy_del->get_status() && array( 'deleted' => true ) === $legacy_del->get_data(), 'legacy DELETE response unchanged' );
	j3_ok( $legacy_watch === $sources->getSource( $legacy_post )['folder_watch_id'] && 'j3Leg0001xx' === $sources->getSource( $legacy_post )['google_file_id'], 'legacy DELETE leaves member posts as before' );

	// Folder record keys: the earlier ones in order, plus the two additive ones.
	$listed = j3_by( j3_rest( 'GET', '/folders' )->get_data()['folders'], 'id' );
	j3_ok( array( 'id', 'ownerUserId', 'folderId', 'driveId', 'folderName', 'webViewLink', 'includeSubfolders', 'postType', 'postStatus', 'syncInterval', 'effectiveInterval', 'layoutPreset', 'elementorSync', 'elementorPreset', 'status', 'pendingCount', 'importedCount', 'totalCount', 'overflow', 'failed', 'excludedFileIds', 'excludedFolderIds', 'parentPath', 'lastScanAt', 'nextScanAt', 'ownerDisplayName', 'lastError', 'createdAt' ) === array_keys( $listed[ $watch_id ] ), 'GET /folders record keeps its keys and adds folder exclusions and the parent path' );

	// Pure reconciler math used by the selected actions.
	$reconciler = new FolderWatchReconciler();
	$math       = $reconciler->excludeSelected( array( 'a', 'b' ), array( array( 'fileId' => 'b' ) ), array( 'c' ), array( 'b', 'c', 'b' ) );
	j3_ok( array( 'a' ) === $math['pending'] && array() === $math['failed'] && array( 'c', 'b' ) === $math['excluded'] && array( 'b' ) === $math['added'], 'excludeSelected list math' );
	$math = $reconciler->requeueSelected( array( 'a' ), array( array( 'fileId' => 'b' ) ), array( 'a', 'b' ) );
	j3_ok( array( 'a', 'b' ) === $math['pending'] && array() === $math['failed'] && array( 'b' ) === $math['added'], 'requeueSelected list math' );

	// Changed for sources comes from a recorded scan, never from a listing.
	$sources->recordRemoteModifiedTime( $post_a1, '2026-10-09T00:00:00.000Z' );
	$rows = j3_by( j3_rest( 'GET', '/sources', null, array( 'per_page' => 100, 'search' => 'j3' ) )->get_data()['sources'], 'postId' );
	j3_ok( 'Changed' === $rows[ $post_a1 ]['displayStatus'], 'source edited in Drive after the last sync shows Changed' );
	j3_ok( '2026-10-09T00:00:00.000Z' === $rows[ $post_a1 ]['remoteModifiedTime'], 'a Changed source carries the Drive modified time the scan recorded' );
	j3_ok( SourceDisplayStatus::isNewerModifiedTime( '2026-10-02T00:00:00Z', '2026-10-01T00:00:00Z' ) && ! SourceDisplayStatus::isNewerModifiedTime( '', '2026-10-01T00:00:00Z' ), 'modified-time comparison' );

	// Folder rows: post counts, modified dates, and whole-subfolder exclusion.
	echo "== folder rows and subfolder exclusion ==\n";
	wp_set_current_user( $user_a );
	$connect( $user_a, 'j3-access-a' );
	$nodes = j3_by( j3_rest( 'GET', '/folders/' . $watch_id . '/inventory' )->get_data()['folders'], 'id' );
	j3_ok( null === $nodes['j3Root0001x']['modifiedTime'] && '2026-10-01T00:00:00.000Z' === $nodes['j3Sub0001xx']['modifiedTime'], 'subfolder carries its Drive modified time; the watched folder has none' );
	j3_ok( is_int( $nodes['j3Sub0001xx']['postCount'] ) && $nodes['j3Root0001x']['postCount'] >= $nodes['j3Sub0001xx']['postCount'] && false === $nodes['j3Sub0001xx']['excluded'], 'folder nodes carry a post count and are included by default' );

	$patched = j3_rest( 'PATCH', '/folders/' . $watch_id, array( 'excludedFolderIds' => array( 'j3Sub0001xx', 'j3Root0001x' ) ) );
	j3_ok( 200 === $patched->get_status() && in_array( 'j3Sub0001xx', $patched->get_data()['excludedFolderIds'], true ), 'PATCH stores excluded folder ids' );
	$excluded_view = j3_rest( 'GET', '/folders/' . $watch_id . '/inventory' )->get_data();
	$nodes         = j3_by( $excluded_view['folders'], 'id' );
	$docs          = j3_by( $excluded_view['documents'], 'fileId' );
	j3_ok( true === $nodes['j3Sub0001xx']['excluded'] && false === $nodes['j3Root0001x']['excluded'], 'subfolder is excluded; the watched folder itself never is' );
	j3_ok( 'Excluded' === $docs['j3SubDoc1xx']['status'] && true === $docs['j3SubDoc1xx']['excludedByFolder'] && false === $docs['j3SubDoc1xx']['selectable'], 'Docs in an excluded folder are Excluded and cannot be selected' );
	j3_ok( false === $docs['j3New0001xx']['excludedByFolder'] && false === $docs['j3Mem0001xx']['excludedByFolder'], 'Docs outside the excluded folder are not folder-excluded' );
	$stored = $watches->get( $watch_id );
	j3_ok( ! in_array( 'j3SubDoc1xx', (array) ( $stored['excludedFileIds'] ?? array() ), true ) && ! in_array( 'j3SubDoc1xx', (array) ( $stored['pendingFileIds'] ?? array() ), true ), 'folder exclusion leaves the per-Doc list alone and queues nothing from the folder' );

	$included = j3_rest( 'PATCH', '/folders/' . $watch_id, array( 'excludedFolderIds' => array() ) );
	$docs     = j3_by( j3_rest( 'GET', '/folders/' . $watch_id . '/inventory' )->get_data()['documents'], 'fileId' );
	j3_ok( array() === $included->get_data()['excludedFolderIds'] && 'Excluded' !== $docs['j3SubDoc1xx']['status'] && false === $docs['j3SubDoc1xx']['excludedByFolder'], 'including the folder again restores its Docs' );

	// Drive parent path: outermost first, without the Drive root or the folder itself.
	$GLOBALS['j3_meta']['j3Root0001x'] = array( 'id' => 'j3Root0001x', 'name' => 'Contoso', 'parents' => array( 'j3Par0001xx' ) );
	$GLOBALS['j3_meta']['j3Par0001xx'] = array( 'id' => 'j3Par0001xx', 'name' => 'Acme', 'parents' => array( 'j3Par0002xx' ) );
	$GLOBALS['j3_meta']['j3Par0002xx'] = array( 'id' => 'j3Par0002xx', 'name' => 'Clients', 'parents' => array( 'j3DriveRoot' ) );
	$GLOBALS['j3_meta']['j3DriveRoot'] = array( 'id' => 'j3DriveRoot', 'name' => 'My Drive' );
	$with_path                         = $folder_service->withParentPath( (array) $watches->get( $watch_id ) );
	j3_ok( array( array( 'id' => 'j3Par0002xx', 'name' => 'Clients' ), array( 'id' => 'j3Par0001xx', 'name' => 'Acme' ) ) === FolderWatchService::parentPathOf( $with_path ) && ! FolderWatchService::parentPathIsStale( $with_path ), 'parent path lists Drive folders above the watch, outermost first' );
	unset( $GLOBALS['j3_meta']['j3Par0002xx'] );
	j3_ok( array( array( 'id' => 'j3Par0001xx', 'name' => 'Acme' ) ) === FolderWatchService::parentPathOf( $folder_service->withParentPath( $with_path ) ), 'parent path stops quietly at a folder the owner cannot read' );
	unset( $GLOBALS['j3_meta']['j3Root0001x'] );
	j3_ok( FolderWatchService::parentPathOf( $with_path ) === FolderWatchService::parentPathOf( $folder_service->withParentPath( $with_path ) ), 'a failed lookup keeps the stored parent path' );

	// Google sign-out time: recorded once, reported on the account, cleared by reconnecting.
	$tokens->markSignedOut( $user_a );
	$first_mark = $tokens->signedOutAt( $user_a );
	$account    = j3_rest( 'GET', '/oauth/google/account' )->get_data();
	j3_ok( '' !== $first_mark && $first_mark === $account['signedOutAt'] && 'reconnect_required' === $account['connectionState'], 'signed-out account reports the time and needs reconnecting' );
	$connect( $user_a, 'j3-access-a' );
	$account = j3_rest( 'GET', '/oauth/google/account' )->get_data();
	j3_ok( '' === $tokens->signedOutAt( $user_a ) && '' === $account['signedOutAt'] && 'connected' === $account['connectionState'], 'reconnecting clears the sign-out time' );
	j3_ok( array_key_exists( 'mineLastSyncedAt', j3_rest( 'GET', '/workspace' )->get_data()['sourceSummary'] ), 'workspace summary carries the viewer\'s last successful sync' );
} catch ( Throwable $error ) {
	j3_ok( false, 'suite crashed: ' . get_class( $error ) . ' ' . $error->getMessage() . ' @' . basename( $error->getFile() ) . ':' . $error->getLine() );
} finally {
	$wpdb->query( 'ROLLBACK' );
	wp_cache_flush();
}

j3_ok( $j3_before === j3_snapshot(), 'settings, watches, cron, tokens, and users rolled back' );

echo 'PASS ' . $GLOBALS['j3_pass'] . ' FAIL ' . $GLOBALS['j3_fail'] . "\n";
exit( $GLOBALS['j3_fail'] > 0 ? 1 : 0 );

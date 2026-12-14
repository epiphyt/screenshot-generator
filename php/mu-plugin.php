<?php
/**
 * Must-use plugin for a clean and deterministic screenshot environment.
 * 
 * Copied into the Playground site by setup.php.
 * 
 * @author	Epiphyt
 * @license	GPL2
 * @package	epiphyt\Screenshot_Generator
 */
declare(strict_types = 1);

// unreachable hosts like update or license servers only add notices
\add_filter( 'pre_http_request', static function( mixed $response, array $args, string $url ): mixed {
	$host = (string) \wp_parse_url( $url, \PHP_URL_HOST );
	
	foreach ( (array) \get_option( 'screenshot_generator_blocked_hosts', [] ) as $blocked_host ) {
		$blocked_host = (string) $blocked_host;
		
		if ( $host === $blocked_host || \str_ends_with( $host, '.' . $blocked_host ) ) {
			return new \WP_Error( 'screenshot_generator_blocked_host', 'External requests to this host are disabled while taking screenshots.' );
		}
	}
	
	return $response;
}, 10, 3 );

// admin notices are not part of the product and differ between environments
\add_action( 'in_admin_header', static function(): void {
	\remove_all_actions( 'admin_notices' );
	\remove_all_actions( 'all_admin_notices' );
	\remove_all_actions( 'network_admin_notices' );
}, \PHP_INT_MAX );

// available core and translation updates depend on the time of the run
\add_action( 'admin_bar_menu', static function( \WP_Admin_Bar $admin_bar ): void {
	$admin_bar->remove_node( 'updates' );
}, \PHP_INT_MAX );

\add_filter( 'show_admin_bar', '__return_false' );

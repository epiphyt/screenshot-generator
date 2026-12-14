<?php
/**
 * Prepare a WordPress Playground site for screenshots.
 * 
 * Required from a blueprint "runPHP" step after all plugins have been activated.
 * The run configuration is passed via the SCREENSHOT_GENERATOR constant:
 * 
 * - blockedHosts: hosts (including subdomains) that must not be requested
 * - locale: WordPress locale of the site
 * - seed: path to a configuration-specific seed script inside the site
 * - user: login of the admin user
 * 
 * @author	Epiphyt
 * @license	GPL2
 * @package	epiphyt\Screenshot_Generator
 */
declare(strict_types = 1);

require_once '/wordpress/wp-load.php';
require_once \ABSPATH . 'wp-admin/includes/user.php';

$screenshot_generator = \defined( 'SCREENSHOT_GENERATOR' ) && \is_array( \SCREENSHOT_GENERATOR ) ? \SCREENSHOT_GENERATOR : [];

\update_option( 'screenshot_generator_blocked_hosts', (array) ( $screenshot_generator['blockedHosts'] ?? [] ) );

$screenshot_generator_user = \get_user_by( 'login', (string) ( $screenshot_generator['user'] ?? 'admin' ) );

if ( $screenshot_generator_user instanceof \WP_User ) {
	global $wpdb;
	
	// use the site language in the admin
	\update_user_meta( $screenshot_generator_user->ID, 'locale', '' );
	// prevent welcome guides and modals from covering the editor
	\update_user_meta( $screenshot_generator_user->ID, $wpdb->get_blog_prefix() . 'persisted_preferences', [
		'core' => [
			'enableChoosePatternModal' => false,
		],
		'core/edit-post' => [
			'welcomeGuide' => false,
			'welcomeGuideTemplate' => false,
		],
		'_modified' => \gmdate( 'c' ),
	] );
}

if ( ! \is_dir( \WPMU_PLUGIN_DIR ) ) {
	\wp_mkdir_p( \WPMU_PLUGIN_DIR );
}

\copy( __DIR__ . '/mu-plugin.php', \WPMU_PLUGIN_DIR . '/screenshot-generator.php' );

if ( ! empty( $screenshot_generator['seed'] ) ) {
	require (string) $screenshot_generator['seed'];
}

// seed scripts may change the permalink structure or register post types
\flush_rewrite_rules();

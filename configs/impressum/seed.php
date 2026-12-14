<?php
/**
 * Seed a WordPress Playground site with localized pseudo test data for
 * screenshots of Impressum.
 * 
 * Required by the screenshot generator's setup.php after the plugin has been
 * activated. The locale is passed via the SCREENSHOT_GENERATOR constant.
 * 
 * @author	Epiphyt
 * @license	GPL2
 * @package	epiphyt\Screenshot_Generator
 */
declare(strict_types = 1);

$impressum_locale = (string) ( \SCREENSHOT_GENERATOR['locale'] ?? 'en_US' );
$impressum_is_german = \str_starts_with( $impressum_locale, 'de' );
$impressum_text = $impressum_is_german ? [
	'address' => "Musterstraße 1\n12345 Musterstadt",
	'data_protection_officer' => 'Max Mustermann',
	'name' => 'Erika Musterfrau',
	'email' => 'erika.mustermann@example.com',
	'first_name' => 'Erika',
	'imprint_title' => 'Impressum',
	'last_name' => 'Musterfrau',
	'phone' => '+49 123 4567890',
	'register' => "Registergericht: Amtsgericht Musterstadt\nRegisternummer: HRB 12345",
	'service_description' => 'Auf dieser Website informiert die Erika Musterfrau GmbH über ihre Beratungsleistungen rund um nachhaltiges Webdesign und bietet die Möglichkeit, direkt Kontakt aufzunehmen.',
	'tagline' => 'Zauberhafte Testinstanz',
] : [
	'address' => "123 Main Street\nAnytown 12345",
	'data_protection_officer' => 'John Doe',
	'name' => 'Jane Doe',
	'email' => 'jane.doe@example.com',
	'first_name' => 'Jane',
	'imprint_title' => 'Imprint',
	'last_name' => 'Doe',
	'phone' => '+1 123 4567890',
	'register' => "Register court: District Court Anytown\nRegister number: HRB 12345",
	'service_description' => 'On this website, Jane Doe GmbH provides information about its consulting services for sustainable web design and offers the possibility to get in touch directly.',
	'tagline' => 'Nifty test instance',
];
$impressum_person = $impressum_text['first_name'] . ' ' . $impressum_text['last_name'];

\update_option( 'blogname', $impressum_person );
\update_option( 'blogdescription', $impressum_text['tagline'] );
\update_option( 'permalink_structure', '/%postname%/' );

// remove default content so that it doesn't show up in the navigation
foreach ( \get_posts( [
	'posts_per_page' => -1,
	'post_status' => 'any',
	'post_type' => [ 'page', 'post' ],
] ) as $impressum_post ) {
	\wp_delete_post( $impressum_post->ID, true );
}

// fixed IDs make the pages addressable from the screenshot configuration
$impressum_pages = [
	1001 => [
		'block' => 'impressum/imprint',
		'slug' => 'imprint',
		'title' => $impressum_text['imprint_title'],
	],
];

foreach ( $impressum_pages as $impressum_id => $impressum_page ) {
	\wp_insert_post( [
		'import_id' => $impressum_id,
		'menu_order' => $impressum_id,
		'post_content' => '<!-- wp:' . $impressum_page['block'] . ' /-->',
		'post_name' => $impressum_page['slug'],
		'post_status' => 'publish',
		'post_title' => $impressum_page['title'],
		'post_type' => 'page',
	] );
}

// the frontend outputs the fields in the stored order, so it follows the settings form
\update_option( 'impressum_imprint_options', [ // phpcs:ignore SlevomatCodingStandard.Arrays.AlphabeticallySortedByKeys.IncorrectKeyOrder
	'page' => 1001,
	'country' => 'deu',
	'legal_entity' => 'individual',
	'name' => $impressum_text['name'],
	'address' => $impressum_text['address'],
	'email' => $impressum_text['email'],
	'phone' => $impressum_text['phone'],
	'press_law_checkbox' => '1',
	'press_law_person' => $impressum_person . "\n" . $impressum_text['address'],
	'vat_id' => 'DE123456789',
	'register' => $impressum_text['register'],
	'data_protection_officer_name' => $impressum_text['data_protection_officer'],
] );

$impressum_user = \get_user_by( 'login', 'admin' );

if ( $impressum_user instanceof \WP_User ) {
	\wp_update_user( [
		'display_name' => $impressum_person,
		'first_name' => $impressum_text['first_name'],
		'ID' => $impressum_user->ID,
		'last_name' => $impressum_text['last_name'],
	] );
}

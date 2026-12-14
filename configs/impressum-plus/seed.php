<?php
/**
 * Seed a WordPress Playground site with localized pseudo test data for
 * screenshots of Impressum Plus.
 * 
 * Required by the screenshot generator's setup.php after the plugin has been
 * activated. The locale is passed via the SCREENSHOT_GENERATOR constant.
 * 
 * @author	Epiphyt
 * @license	GPL2
 * @package	epiphyt\Screenshot_Generator
 */
declare(strict_types = 1);

$impressum_plus_locale = (string) ( \SCREENSHOT_GENERATOR['locale'] ?? 'en_US' );
$impressum_plus_is_german = \str_starts_with( $impressum_plus_locale, 'de' );
$impressum_plus_text = $impressum_plus_is_german ? [
	'accessibility_title' => 'Erklärung zur Barrierefreiheit',
	'address' => "Musterstraße 1\n12345 Musterstadt",
	'capital_stock' => '25.000 €',
	'company' => 'Erika Mustermann GmbH',
	'data_protection_officer' => 'Max Mustermann',
	'email' => 'erika.mustermann@example.com',
	'first_name' => 'Erika',
	'imprint_title' => 'Impressum',
	'last_name' => 'Mustermann',
	'phone' => '+49 123 4567890',
	'privacy_title' => 'Datenschutzerklärung',
	'register' => "Registergericht: Amtsgericht Musterstadt\nRegisternummer: HRB 12345",
	'replacement_text' => 'YouTube-Videos binden wir ausschließlich über den erweiterten Datenschutzmodus (youtube-nocookie.com) ein. Eine Verbindung zu YouTube wird erst hergestellt, wenn Sie ein Video aktiv starten.',
	'replacement_title' => 'YouTube mit erweitertem Datenschutzmodus',
	'representative' => 'Erika Mustermann (Geschäftsführerin)',
	'service_description' => 'Auf dieser Website informiert die Erika Mustermann GmbH über ihre Beratungsleistungen rund um nachhaltiges Webdesign und bietet die Möglichkeit, direkt Kontakt aufzunehmen.',
	'tagline' => 'Zauberhafte Testinstanz',
] : [
	'accessibility_title' => 'Accessibility Statement',
	'address' => "123 Main Street\nAnytown 12345",
	'capital_stock' => '€25,000',
	'company' => 'Jane Doe GmbH',
	'data_protection_officer' => 'John Doe',
	'email' => 'jane.doe@example.com',
	'first_name' => 'Jane',
	'imprint_title' => 'Imprint',
	'last_name' => 'Doe',
	'phone' => '+1 123 4567890',
	'privacy_title' => 'Privacy Policy',
	'register' => "Register court: District Court Anytown\nRegister number: HRB 12345",
	'replacement_text' => 'We embed YouTube videos exclusively in privacy-enhanced mode (youtube-nocookie.com). A connection to YouTube is only established once you actively start a video.',
	'replacement_title' => 'YouTube in privacy-enhanced mode',
	'representative' => 'Jane Doe (Managing Director)',
	'service_description' => 'On this website, Jane Doe GmbH provides information about its consulting services for sustainable web design and offers the possibility to get in touch directly.',
	'tagline' => 'Nifty test instance',
];
$impressum_plus_person = $impressum_plus_text['first_name'] . ' ' . $impressum_plus_text['last_name'];

\update_option( 'blogname', $impressum_plus_person );
\update_option( 'blogdescription', $impressum_plus_text['tagline'] );
\update_option( 'permalink_structure', '/%postname%/' );

// remove default content so that it doesn't show up in the navigation
foreach ( \get_posts( [
	'posts_per_page' => -1,
	'post_status' => 'any',
	'post_type' => [ 'page', 'post' ],
] ) as $impressum_plus_post ) {
	\wp_delete_post( $impressum_plus_post->ID, true );
}

// fixed IDs make the pages addressable from the screenshot configuration
$impressum_plus_pages = [
	1001 => [
		'block' => 'impressum/imprint',
		'slug' => 'imprint',
		'title' => $impressum_plus_text['imprint_title'],
	],
	1002 => [
		'block' => 'impressum/privacy',
		'slug' => 'privacy-policy',
		'title' => $impressum_plus_text['privacy_title'],
	],
	1003 => [
		'block' => 'impressum/accessibility-information',
		'slug' => 'accessibility-statement',
		'title' => $impressum_plus_text['accessibility_title'],
	],
];

foreach ( $impressum_plus_pages as $impressum_plus_id => $impressum_plus_page ) {
	\wp_insert_post( [
		'import_id' => $impressum_plus_id,
		'menu_order' => $impressum_plus_id,
		'post_content' => '<!-- wp:' . $impressum_plus_page['block'] . ' /-->',
		'post_name' => $impressum_plus_page['slug'],
		'post_status' => 'publish',
		'post_title' => $impressum_plus_page['title'],
		'post_type' => 'page',
	] );
}

\update_option( 'wp_page_for_privacy_policy', 1002 );

// the frontend outputs the fields in the stored order, so it follows the settings form
\update_option( 'impressum_imprint_options', [ // phpcs:ignore SlevomatCodingStandard.Arrays.AlphabeticallySortedByKeys.IncorrectKeyOrder
	'page' => 1001,
	'country' => 'deu',
	'legal_entity' => 'gmbh',
	'name' => $impressum_plus_text['company'],
	'address' => $impressum_plus_text['address'],
	'email' => $impressum_plus_text['email'],
	'phone' => $impressum_plus_text['phone'],
	'press_law_checkbox' => '1',
	'press_law_person' => $impressum_plus_person . "\n" . $impressum_plus_text['address'],
	'vat_id' => 'DE123456789',
	'register' => $impressum_plus_text['register'],
	'representative' => $impressum_plus_text['representative'],
	'capital_stock' => $impressum_plus_text['capital_stock'],
	'data_protection_officer_name' => $impressum_plus_text['data_protection_officer'],
	'data_protection_officer_email' => 'privacy@example.com',
	'online_dispute_resolution' => 'no-participation',
] );

\update_option( 'impressum_privacy_options', [
	'comments_usage' => '1',
	'contact_form_usage' => '1',
	'logfile_days' => '7',
	'logfile_ip_shortening' => '1',
	'matomo_anonymize_ip' => '1',
	'matomo_usage' => '1',
	'newsletter_usage' => '1',
	'youtube_usage' => '1',
] );

\update_option( 'impressum_accessibility_information_options', [
	'incompatibilities' => 'no',
	'service_description' => $impressum_plus_text['service_description'],
] );

$impressum_plus_replacement_id = \wp_insert_post( [
	'import_id' => 1004,
	'post_content' => '<!-- wp:paragraph --><p>' . \esc_html( $impressum_plus_text['replacement_text'] ) . '</p><!-- /wp:paragraph -->',
	'post_status' => 'publish',
	'post_title' => $impressum_plus_text['replacement_title'],
	'post_type' => 'epi_privacy_replace',
] );

if ( \is_int( $impressum_plus_replacement_id ) && $impressum_plus_replacement_id > 0 ) {
	\update_post_meta( $impressum_plus_replacement_id, 'replacement_replace', true );
	\update_post_meta( $impressum_plus_replacement_id, 'replacement_section', 'impressum_privacy_youtube_content' );
}

$impressum_plus_user = \get_user_by( 'login', 'admin' );

if ( $impressum_plus_user instanceof \WP_User ) {
	\wp_update_user( [
		'display_name' => $impressum_plus_person,
		'first_name' => $impressum_plus_text['first_name'],
		'ID' => $impressum_plus_user->ID,
		'last_name' => $impressum_plus_text['last_name'],
	] );
}

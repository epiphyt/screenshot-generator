/**
 * Screenshot configuration for Impressum Plus.
 */

/**
 * Pages created by seed.php with fixed IDs.
 */
const PAGE = {
	accessibility: 1003,
	imprint: 1001,
	privacy: 1002,
	replacement: 1004,
};

/**
 * Get a screenshot definition of a settings tab.
 *
 * @param {Object} shot Screenshot definition without URL
 * @param {string} tab  Settings tab
 * @return {Object} Screenshot definition
 */
const settings = ( shot, tab ) => ( {
	...shot,
	type: 'admin',
	url: `/wp-admin/options-general.php?page=impressum&imprint_tab=${ tab }`,
	// rendered until the React settings app has been loaded
	waitForDetached: '.impressum-settings-root__fallback',
} );

export default {
	blockedHosts: [ 'epiph.yt' ],
	locales: [ 'en_US', 'de_DE' ],
	name: 'Impressum Plus',
	plugins: [ { path: '../../plugins/impressum-plus' } ],
	// the imprint page only exists after the seed script has finished
	readyPath: `/?page_id=${ PAGE.imprint }`,
	seed: 'impressum-plus/seed.php',
	shots: [
		{
			id: 'frontend-imprint',
			names: { de: 'frontend-impressum', en: 'frontend-imprint' },
			type: 'frontend',
			url: `/?page_id=${ PAGE.imprint }`,
		},
		{
			id: 'frontend-privacy-policy',
			names: {
				de: 'frontend-datenschutzerklaerung',
				en: 'frontend-privacy-policy',
			},
			type: 'frontend',
			url: `/?page_id=${ PAGE.privacy }`,
		},
		{
			id: 'frontend-accessibility-statement',
			names: {
				de: 'frontend-barrierefreiheitserklaerung',
				en: 'frontend-accessibility-statement',
			},
			type: 'frontend',
			url: `/?page_id=${ PAGE.accessibility }`,
		},
		{
			block: 'impressum/imprint',
			id: 'editor-imprint-block',
			names: { de: 'editor-impressum-block', en: 'editor-imprint-block' },
			type: 'editor',
			url: `/wp-admin/post.php?post=${ PAGE.imprint }&action=edit`,
		},
		{
			block: 'impressum/privacy',
			id: 'editor-privacy-policy-block',
			names: {
				de: 'editor-datenschutzerklaerung-block',
				en: 'editor-privacy-policy-block',
			},
			type: 'editor',
			url: `/wp-admin/post.php?post=${ PAGE.privacy }&action=edit`,
		},
		{
			block: 'impressum/accessibility-information',
			id: 'editor-accessibility-statement-block',
			names: {
				de: 'editor-barrierefreiheitserklaerung-block',
				en: 'editor-accessibility-statement-block',
			},
			type: 'editor',
			url: `/wp-admin/post.php?post=${ PAGE.accessibility }&action=edit`,
		},
		{
			id: 'editor-privacy-policy-replacement',
			names: {
				de: 'editor-datenschutzerklaerung-ersetzung',
				en: 'editor-privacy-policy-replacement',
			},
			panel: 'impressum-plus-replacements-settings/impressum-plus-replacements-panel',
			type: 'editor',
			url: `/wp-admin/post.php?post=${ PAGE.replacement }&action=edit`,
		},
		settings(
			{
				id: 'settings-imprint',
				names: { de: 'einstellungen-impressum', en: 'settings-imprint' },
			},
			'imprint'
		),
		settings(
			{
				id: 'settings-privacy-policy',
				names: {
					de: 'einstellungen-datenschutzerklaerung',
					en: 'settings-privacy-policy',
				},
			},
			'privacy'
		),
		settings(
			{
				id: 'settings-accessibility-statement',
				names: {
					de: 'einstellungen-barrierefreiheitserklaerung',
					en: 'settings-accessibility-statement',
				},
			},
			'accessibility_information'
		),
		settings(
			{
				// display the fields only available for a sender
				actions: [
					{ check: 'input[type="checkbox"][id$="-is_sender"]' },
				],
				id: 'settings-api',
				names: { de: 'einstellungen-api', en: 'settings-api' },
			},
			'api'
		),
	],
};

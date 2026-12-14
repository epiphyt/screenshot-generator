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
	name: 'Impressum',
	plugins: [ { path: '../../plugins/impressum' } ],
	// the imprint page only exists after the seed script has finished
	readyPath: `/?page_id=${ PAGE.imprint }`,
	seed: 'impressum/seed.php',
	shots: [
		{
			id: 'frontend-imprint',
			names: { de: 'frontend-impressum', en: 'frontend-imprint' },
			type: 'frontend',
			url: `/?page_id=${ PAGE.imprint }`,
		},
		{
			block: 'impressum/imprint',
			id: 'editor-imprint-block',
			names: { de: 'editor-impressum-block', en: 'editor-imprint-block' },
			type: 'editor',
			url: `/wp-admin/post.php?post=${ PAGE.imprint }&action=edit`,
		},
		settings(
			{
				id: 'settings-imprint',
				names: { de: 'einstellungen-impressum', en: 'settings-imprint' },
			},
			'imprint'
		),
	],
};

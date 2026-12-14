/* eslint-disable no-console -- command line script */
/**
 * Capture the screenshots of a configuration in a running Playground site.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { ADMIN_PASSWORD, ADMIN_USER } from './playground.mjs';

/**
 * Styles that hide volatile UI, e.g. tooltips and the blinking caret.
 */
const BASE_CSS =
	'.components-tooltip { display: none !important; } * { caret-color: transparent !important; }';

/**
 * Get the language code used for file names and folders of a locale.
 *
 * @param {string} locale WordPress locale, e.g. de_DE
 * @return {string} Language code, e.g. de
 */
export const getLanguage = ( locale ) =>
	locale.split( '_' )[ 0 ].toLowerCase();

/**
 * Normalize a value that can be a single item or a list.
 *
 * @param {*} value Value
 * @return {Array} List
 */
const toArray = ( value ) => {
	if ( value === undefined || value === null ) {
		return [];
	}

	return Array.isArray( value ) ? value : [ value ];
};

/**
 * Wait until no loading spinner is visible in the page or any of its frames.
 *
 * @param {import('playwright').Page} page Page
 */
async function waitForSpinners( page ) {
	const start = Date.now();

	while ( Date.now() - start < 30000 ) {
		let visible = 0;

		for ( const frame of page.frames() ) {
			visible += await frame
				.locator( '.components-spinner:visible' )
				.count()
				.catch( () => 0 );
		}

		if ( visible === 0 ) {
			return;
		}

		await page.waitForTimeout( 250 );
	}
}

/**
 * Select a block or open a document panel in the block editor.
 *
 * @param {import('playwright').Page} page Page
 * @param {Object}                    shot Screenshot definition
 */
async function prepareEditor( page, shot ) {
	await page.waitForFunction(
		() =>
			window.wp?.data?.select( 'core/block-editor' )?.getBlocks()
				.length > 0
	);
	await page.evaluate(
		( { blockName, panel } ) => {
			const { dispatch, select } = window.wp.data;

			if ( ! blockName ) {
				dispatch( 'core/edit-post' ).openGeneralSidebar(
					'edit-post/document'
				);

				if (
					panel &&
					! select( 'core/editor' ).isEditorPanelOpened( panel )
				) {
					dispatch( 'core/editor' ).toggleEditorPanelOpened( panel );
				}

				return;
			}

			const block = select( 'core/block-editor' )
				.getBlocks()
				.find( ( { name } ) => name === blockName );

			if ( block ) {
				dispatch( 'core/block-editor' ).selectBlock( block.clientId );
				// keeps the block selected but hides its toolbar, which
				// would otherwise cover the page title
				dispatch( 'core/block-editor' ).startTyping();
			}

			dispatch( 'core/edit-post' ).openGeneralSidebar(
				'edit-post/block'
			);
		},
		{ blockName: shot.block ?? null, panel: shot.panel ?? null }
	);
}

/**
 * Run a single action of a screenshot definition.
 *
 * Actions only change the displayed state, nothing is saved.
 *
 * @param {import('playwright').Page} page   Page
 * @param {Object}                    action Action, e.g. { "check": "#id" }
 */
async function runAction( page, action ) {
	if ( 'check' in action ) {
		await page.locator( action.check ).check();
	} else if ( 'click' in action ) {
		await page.locator( action.click ).click();
	} else if ( 'fill' in action ) {
		await page.locator( action.fill ).fill( String( action.value ?? '' ) );
	} else if ( 'hover' in action ) {
		await page.locator( action.hover ).hover();
	} else if ( 'press' in action ) {
		await page.keyboard.press( action.press );
	} else if ( 'select' in action ) {
		await page.locator( action.select ).selectOption( action.value );
	} else if ( 'uncheck' in action ) {
		await page.locator( action.uncheck ).uncheck();
	} else if ( 'wait' in action ) {
		await page.waitForTimeout( Number( action.wait ) );
	}
}

/**
 * Bring a page into the state that should be captured.
 *
 * @param {import('playwright').Page} page Page
 * @param {Object}                    shot Screenshot definition
 * @param {string}                    css  Additional styles
 */
async function preparePage( page, shot, css ) {
	if ( shot.type === 'editor' ) {
		await prepareEditor( page, shot );
	}

	for ( const selector of toArray( shot.waitFor ) ) {
		await page.waitForSelector( selector );
	}

	for ( const selector of toArray( shot.waitForDetached ) ) {
		await page.waitForSelector( selector, { state: 'detached' } );
	}

	for ( const action of shot.actions ?? [] ) {
		await runAction( page, action );
	}

	await page.waitForLoadState( 'networkidle' );
	await waitForSpinners( page );
	await page.evaluate( () => document.fonts.ready );

	// selecting a block focuses its first control, which shows a focus ring
	// and a tooltip
	for ( const frame of page.frames() ) {
		await frame
			.addStyleTag( { content: `${ BASE_CSS } ${ css }` } )
			.catch( () => {} );
		await frame
			// eslint-disable-next-line @wordpress/no-global-active-element -- runs in the browser, not in React
			.evaluate( () => document.activeElement?.blur?.() )
			.catch( () => {} );
	}

	// let transitions and layout shifts settle
	await page.waitForTimeout( 750 );
}

/**
 * Take all screenshots of a configuration for a locale.
 *
 * @param {Object}                       options          Options
 * @param {import('playwright').Browser} options.browser  Browser
 * @param {string}                       options.baseUrl  Site URL
 * @param {Object}                       options.config   Configuration
 * @param {string}                       options.locale   WordPress locale
 * @param {string}                       options.outDir   Output directory of the configuration
 * @param {string}                       options.prefix   File name prefix
 * @param {Object[]}                     options.shots    Screenshot definitions
 * @param {Object}                       options.viewport Viewport (width, height, scale)
 * @return {Promise<number>} Number of failed screenshots
 */
export async function captureLocale( {
	baseUrl,
	browser,
	config,
	locale,
	outDir,
	prefix,
	shots,
	viewport,
} ) {
	const language = getLanguage( locale );
	const languageDir = path.join( outDir, language );
	const contextOptions = {
		colorScheme: 'light',
		deviceScaleFactor: viewport.scale,
		locale: locale.replace( '_', '-' ),
		reducedMotion: 'reduce',
		viewport: { height: viewport.height, width: viewport.width },
	};
	const frontendContext = await browser.newContext( contextOptions );
	const adminContext = await browser.newContext( contextOptions );
	let failed = 0;

	await mkdir( languageDir, { recursive: true } );

	if ( shots.some( ( shot ) => shot.type !== 'frontend' ) ) {
		const loginPage = await adminContext.newPage();

		await loginPage.goto( `${ baseUrl }/wp-login.php` );
		await loginPage.fill( '#user_login', ADMIN_USER );
		await loginPage.fill( '#user_pass', ADMIN_PASSWORD );
		await Promise.all( [
			loginPage.waitForURL( '**/wp-admin/**' ),
			loginPage.click( '#wp-submit' ),
		] );
		await loginPage.close();
	}

	for ( const shot of shots ) {
		const context =
			shot.type === 'frontend' ? frontendContext : adminContext;
		const page = await context.newPage();
		const name = shot.names?.[ language ] ?? shot.names?.en ?? shot.id;
		const file = path.join( languageDir, `${ prefix }${ name }.png` );

		try {
			await page.goto( baseUrl + shot.url, { waitUntil: 'load' } );
			await preparePage( page, shot, config.css );
			await page.screenshot( {
				fullPage: shot.fullPage ?? false,
				path: file,
			} );
			console.log( `  ✓ ${ path.relative( process.cwd(), file ) }` );
		} catch ( error ) {
			failed++;
			console.error( `  ✗ ${ shot.id }: ${ error.message }` );
		} finally {
			await page.close();
		}
	}

	await frontendContext.close();
	await adminContext.close();

	return failed;
}

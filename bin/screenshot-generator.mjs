#!/usr/bin/env node
/* eslint-disable no-console -- command line script */
/**
 * Take product screenshots of WordPress plugins in WordPress Playground.
 *
 * Every configuration in configs/<name>.(json|js|mjs) describes the plugins to mount,
 * an optional seed script for localized pseudo data and the screenshots to
 * take. For each configuration and locale, a fresh Playground site is booted
 * and all screenshots are saved with an identical resolution and
 * SEO-friendly, localized file names.
 *
 * Usage: screenshot-generator [options] <config...> (see --help)
 */
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { captureLocale } from '../src/capture.mjs';
import { listConfigs, loadConfig } from '../src/config.mjs';
import { startPlayground } from '../src/playground.mjs';

const HELP = `Take product screenshots of WordPress plugins in WordPress Playground.

Usage: screenshot-generator [options] <config...>

A config is the name of a file in configs/ (without .json, .js or .mjs) or a
path to a JSON or JavaScript configuration file.

Options:
  --all             Use all configurations in configs/
  --list            List all configurations, or the screenshot IDs of the
                    given configurations, and exit
  --locale <list>   Comma-separated WordPress locales (default: from config)
  --only <list>     Comma-separated screenshot IDs (default: all)
  --out <dir>       Output base directory (default: screenshots)
  --prefix <text>   Prefix for every file name, e.g. "my-plugin-"
  --width <px>      Viewport width (default: from config or 1440)
  --height <px>     Viewport height (default: from config or 900)
  --scale <factor>  Device scale factor (default: from config or 2)
  --port <port>     Playground port (default: 9400)
  --wp <version>    WordPress version (default: from config or latest)
  --php <version>   PHP version (default: from config or 8.3)
  --headed          Show the browser window
  --verbose         Print the Playground output
  --help            Show this help

Screenshots are saved as <out>/<config>/<language>/<prefix><name>.png. If a
config defines "output" and --out is not given, they are saved as
<output>/<language>/<prefix><name>.png instead.`;

const { positionals, values: options } = parseArgs( {
	allowPositionals: true,
	options: {
		all: { default: false, type: 'boolean' },
		headed: { default: false, type: 'boolean' },
		height: { type: 'string' },
		help: { default: false, type: 'boolean' },
		list: { default: false, type: 'boolean' },
		locale: { type: 'string' },
		only: { type: 'string' },
		out: { type: 'string' },
		php: { type: 'string' },
		port: { default: '9400', type: 'string' },
		prefix: { type: 'string' },
		scale: { type: 'string' },
		verbose: { default: false, type: 'boolean' },
		width: { type: 'string' },
		wp: { type: 'string' },
	},
} );

/**
 * Split a comma-separated list.
 *
 * @param {string} value List
 * @return {string[]} Items
 */
const splitList = ( value ) =>
	value
		.split( ',' )
		.map( ( item ) => item.trim() )
		.filter( Boolean );

/**
 * Convert an option to a positive number.
 *
 * @param {string|number} value Value
 * @param {string}        name  Option name for the error message
 * @return {number} Number
 */
const toNumber = ( value, name ) => {
	const number = Number( value );

	if ( ! Number.isFinite( number ) || number <= 0 ) {
		throw new Error( `--${ name } must be a positive number.` );
	}

	return number;
};

/**
 * Print the screenshots of the given configurations.
 *
 * @param {Object[]} configs Configurations
 */
function printShots( configs ) {
	for ( const config of configs ) {
		console.log( `${ config.title } (${ config.name })` );

		for ( const shot of config.shots ) {
			console.log( `  ${ shot.id.padEnd( 38 ) } ${ shot.url }` );
		}
	}
}

/**
 * Get the screenshots of each configuration filtered by --only.
 *
 * @param {Object[]} configs Configurations
 * @return {Map<Object, Object[]>} Screenshots per configuration
 */
function getShots( configs ) {
	const only = splitList( options.only ?? '' );
	const unknown = only.filter(
		( id ) =>
			! configs.some( ( config ) =>
				config.shots.some( ( shot ) => shot.id === id )
			)
	);

	if ( unknown.length ) {
		throw new Error(
			`Unknown screenshot ID(s): ${ unknown.join(
				', '
			) }. Use --list to show all.`
		);
	}

	return new Map(
		configs.map( ( config ) => [
			config,
			only.length
				? config.shots.filter( ( shot ) => only.includes( shot.id ) )
				: config.shots,
		] )
	);
}

async function main() {
	if ( options.help ) {
		console.log( HELP );

		return;
	}

	const available = await listConfigs();
	const names = options.all ? available : positionals;

	if ( ! names.length ) {
		if ( options.list ) {
			console.log( available.join( '\n' ) );

			return;
		}

		throw new Error(
			`No configuration given. Available: ${
				available.join( ', ' ) || 'none'
			}. Use --help for usage.`
		);
	}

	const configs = [];

	for ( const name of names ) {
		configs.push( await loadConfig( name ) );
	}

	if ( options.list ) {
		printShots( configs );

		return;
	}

	const shotsPerConfig = getShots( configs );
	const browser = await chromium.launch( { headless: ! options.headed } );
	let failed = 0;

	try {
		for ( const config of configs ) {
			const shots = shotsPerConfig.get( config );

			if ( ! shots.length ) {
				continue;
			}

			const locales = options.locale
				? splitList( options.locale )
				: config.locales;
			const outDir = options.out
				? path.resolve( options.out, config.name )
				: config.output ??
				  path.resolve( 'screenshots', config.name );
			const viewport = {
				height: toNumber(
					options.height ?? config.viewport.height,
					'height'
				),
				scale: toNumber(
					options.scale ?? config.viewport.scale,
					'scale'
				),
				width: toNumber(
					options.width ?? config.viewport.width,
					'width'
				),
			};

			for ( const locale of locales ) {
				console.log(
					`Booting WordPress Playground for ${ config.title } (${ locale }) …`
				);

				const { baseUrl, stop } = await startPlayground( {
					config,
					locale,
					php: options.php ?? config.php,
					port: toNumber( options.port, 'port' ),
					verbose: options.verbose,
					wp: options.wp ?? config.wp,
				} );

				try {
					failed += await captureLocale( {
						baseUrl,
						browser,
						config,
						locale,
						outDir,
						prefix: options.prefix ?? config.prefix,
						shots,
						viewport,
					} );
				} finally {
					await stop();
				}
			}
		}
	} finally {
		await browser.close();
	}

	if ( failed ) {
		process.exitCode = 1;
	}
}

main().catch( ( error ) => {
	console.error( error.message );
	process.exitCode = 1;
} );

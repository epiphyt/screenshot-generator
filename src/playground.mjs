/**
 * Boot a seeded WordPress Playground site for a configuration.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from './config.mjs';

const PLAYGROUND_CLI = '@wp-playground/cli@3.1.66';
const MOUNT = '/wordpress/wp-content/screenshot-generator';

export const ADMIN_USER = 'admin';
export const ADMIN_PASSWORD = 'password';

/**
 * Wait until a URL responds with HTTP 200.
 *
 * @param {string}                               url     URL to poll
 * @param {import('child_process').ChildProcess} server  Playground process
 * @param {number}                               timeout Timeout in milliseconds
 */
async function waitForUrl( url, server, timeout ) {
	const start = Date.now();

	while ( Date.now() - start < timeout ) {
		if ( server.exitCode !== null ) {
			throw new Error(
				`Playground exited with code ${ server.exitCode }.`
			);
		}

		try {
			const response = await fetch( url );

			if ( response.status === 200 ) {
				return;
			}
		} catch {
			// server is not listening yet
		}

		await new Promise( ( resolve ) => setTimeout( resolve, 1000 ) );
	}

	throw new Error( `Timed out waiting for ${ url }.` );
}

/**
 * Build the blueprint steps for a locale.
 *
 * @param {Object} config Configuration
 * @param {string} locale WordPress locale
 * @return {Object[]} Blueprint steps
 */
function getSteps( config, locale ) {
	const steps = [];
	const setup = {
		blockedHosts: config.blockedHosts,
		locale,
		seed: config.seed
			? `${ MOUNT }/seed/${ path.basename( config.seed ) }`
			: null,
		user: ADMIN_USER,
	};
	// base64 avoids any escaping issues inside the PHP string literal
	const encoded = Buffer.from( JSON.stringify( setup ) ).toString( 'base64' );

	if ( locale !== 'en_US' ) {
		steps.push( { language: locale, step: 'setSiteLanguage' } );
	}

	for ( const plugin of config.plugins ) {
		if ( plugin.activate ) {
			steps.push( {
				pluginPath: `${ plugin.slug }/${ plugin.file }`,
				step: 'activatePlugin',
			} );
		}
	}

	steps.push( {
		code: `<?php define( 'SCREENSHOT_GENERATOR', json_decode( base64_decode( '${ encoded }' ), true ) ); require '${ MOUNT }/php/setup.php';`,
		step: 'runPHP',
	} );

	return steps;
}

/**
 * Boot a seeded WordPress Playground site.
 *
 * @param {Object}  options          Options
 * @param {Object}  options.config   Configuration
 * @param {string}  options.locale   WordPress locale
 * @param {number}  options.port     Port
 * @param {string}  options.php      PHP version
 * @param {string}  options.wp       WordPress version
 * @param {boolean} options.verbose  Whether to print the Playground output
 * @return {Promise<{baseUrl: string, stop: () => Promise<void>}>} Site URL and stop function
 */
export async function startPlayground( {
	config,
	locale,
	php,
	port,
	verbose,
	wp,
} ) {
	const tempDir = await mkdtemp(
		path.join( tmpdir(), `screenshot-generator-${ config.name }-` )
	);
	const blueprintPath = path.join( tempDir, 'blueprint.json' );
	const mounts = [
		`--mount=${ path.join( ROOT, 'php' ) }:${ MOUNT }/php`,
		...config.plugins.map(
			( plugin ) =>
				`--mount=${ plugin.source }:/wordpress/wp-content/plugins/${ plugin.slug }`
		),
	];

	if ( config.seed ) {
		mounts.push( `--mount=${ path.dirname( config.seed ) }:${ MOUNT }/seed` );
	}

	await writeFile(
		blueprintPath,
		JSON.stringify( {
			$schema: 'https://playground.wordpress.net/blueprint-schema.json',
			steps: getSteps( config, locale ),
		} )
	);

	const baseUrl = `http://127.0.0.1:${ port }`;
	const output = [];
	const server = spawn(
		'npx',
		[
			'--yes',
			PLAYGROUND_CLI,
			'server',
			`--port=${ port }`,
			`--wp=${ wp }`,
			`--php=${ php }`,
			...mounts,
			`--blueprint=${ blueprintPath }`,
		],
		{ cwd: ROOT, detached: true, stdio: [ 'ignore', 'pipe', 'pipe' ] }
	);
	const collect = ( chunk ) => {
		output.push( chunk.toString() );

		if ( verbose ) {
			process.stdout.write( chunk );
		}
	};

	server.stdout.on( 'data', collect );
	server.stderr.on( 'data', collect );

	const stop = async () => {
		if ( server.exitCode === null ) {
			try {
				process.kill( -server.pid, 'SIGTERM' );
			} catch {
				// process group is already gone
			}

			await new Promise( ( resolve ) => {
				server.once( 'exit', resolve );
				setTimeout( resolve, 5000 );
			} );
		}

		await rm( tempDir, { force: true, recursive: true } );
	};

	try {
		await waitForUrl(
			baseUrl + config.readyPath,
			server,
			5 * 60 * 1000
		);
	} catch ( error ) {
		await stop();

		if ( ! verbose ) {
			process.stderr.write( output.join( '' ) );
		}

		throw error;
	}

	return { baseUrl, stop };
}

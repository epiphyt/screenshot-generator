/**
 * Load and validate screenshot configurations.
 *
 * A configuration is a JSON or JavaScript file, either addressed by its name
 * (looked up in the configs directory) or by its path. Relative paths inside a
 * configuration are resolved against the directory of the configuration file.
 */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(
	path.dirname( fileURLToPath( import.meta.url ) ),
	'..'
);
export const CONFIG_DIR = path.join( ROOT, 'configs' );

export const ACTIONS = [
	'check',
	'click',
	'fill',
	'hover',
	'press',
	'select',
	'uncheck',
	'wait',
];
export const SHOT_TYPES = [ 'admin', 'editor', 'frontend' ];

const DEFAULTS = {
	css: '',
	locales: [ 'en_US' ],
	php: '8.3',
	prefix: '',
	readyPath: '/',
	viewport: { height: 900, scale: 2, width: 1440 },
	wp: 'latest',
};

/**
 * Resolve a path from a configuration file.
 *
 * @param {string} value   Absolute, home-relative (~/…) or relative path
 * @param {string} baseDir Directory relative paths are resolved against
 * @return {string} Absolute path
 */
export function resolvePath( value, baseDir ) {
	if ( value === '~' || value.startsWith( '~/' ) ) {
		return path.join( os.homedir(), value.slice( 1 ) );
	}

	return path.resolve( baseDir, value );
}

/**
 * Supported configuration file extensions, in lookup order.
 */
export const CONFIG_EXTENSIONS = [ '.json', '.js', '.mjs' ];

/**
 * Get the name of a configuration file.
 *
 * @param {string} file Configuration file
 * @return {string} Configuration name
 */
const getConfigName = ( file ) =>
	path.basename( file, path.extname( file ) );

/**
 * Get the names of all configurations in the configs directory.
 *
 * @return {Promise<string[]>} Configuration names
 */
export async function listConfigs() {
	const files = await readdir( CONFIG_DIR ).catch( () => [] );
	const names = files
		.filter( ( file ) => CONFIG_EXTENSIONS.includes( path.extname( file ) ) )
		.map( getConfigName );

	return [ ...new Set( names ) ].sort();
}

/**
 * Get the file of a configuration.
 *
 * @param {string} nameOrPath Configuration name or path to a configuration file
 * @return {string|null} Absolute path to the configuration file, null if not found
 */
function getConfigFile( nameOrPath ) {
	if (
		CONFIG_EXTENSIONS.includes( path.extname( nameOrPath ) ) ||
		nameOrPath.includes( '/' )
	) {
		const file = path.resolve( nameOrPath );

		return existsSync( file ) ? file : null;
	}

	for ( const extension of CONFIG_EXTENSIONS ) {
		const file = path.join( CONFIG_DIR, nameOrPath + extension );

		if ( existsSync( file ) ) {
			return file;
		}
	}

	return null;
}

/**
 * Read the raw content of a configuration file.
 *
 * JavaScript configurations are ES modules whose default export is either the
 * configuration object or a (possibly async) function returning it.
 *
 * @param {string} file Configuration file
 * @return {Promise<Object>} Raw configuration
 */
async function readConfig( file ) {
	if ( path.extname( file ) === '.json' ) {
		return JSON.parse( await readFile( file, 'utf8' ) );
	}

	const { default: exported } = await import( pathToFileURL( file ).href );

	return typeof exported === 'function' ? await exported() : exported;
}

/**
 * Load and validate a configuration.
 *
 * @param {string} nameOrPath Configuration name or path to a configuration file
 * @return {Promise<Object>} Normalized configuration
 */
export async function loadConfig( nameOrPath ) {
	const file = getConfigFile( nameOrPath );

	if ( ! file ) {
		const available = await listConfigs();

		throw new Error(
			`Configuration "${ nameOrPath }" not found. Available: ${
				available.join( ', ' ) || 'none'
			}.`
		);
	}

	const name = getConfigName( file );
	const dir = path.dirname( file );
	const fail = ( message ) => {
		throw new Error( `Configuration "${ name }": ${ message }` );
	};
	let raw;

	try {
		raw = await readConfig( file );
	} catch ( error ) {
		fail( error.message );
	}

	if ( ! raw || typeof raw !== 'object' ) {
		fail( 'the configuration must be an object.' );
	}

	if ( ! Array.isArray( raw.plugins ) || ! raw.plugins.length ) {
		fail( '"plugins" must contain at least one plugin.' );
	}

	const plugins = raw.plugins.map( ( plugin, index ) => {
		const entry = typeof plugin === 'string' ? { path: plugin } : plugin;

		if ( typeof entry?.path !== 'string' ) {
			fail( `"plugins[${ index }].path" is missing.` );
		}

		const source = resolvePath( entry.path, dir );
		const slug = entry.slug ?? path.basename( source );

		if ( ! existsSync( source ) ) {
			fail( `plugin directory ${ source } does not exist.` );
		}

		return {
			activate: entry.activate ?? true,
			file: entry.file ?? `${ slug }.php`,
			slug,
			source,
		};
	} );
	let seed = null;

	if ( raw.seed ) {
		seed = resolvePath( raw.seed, dir );

		if ( ! existsSync( seed ) ) {
			fail( `seed file ${ seed } does not exist.` );
		}
	}

	if ( ! Array.isArray( raw.shots ) || ! raw.shots.length ) {
		fail( '"shots" must contain at least one screenshot.' );
	}

	const ids = new Set();

	for ( const shot of raw.shots ) {
		if ( typeof shot.id !== 'string' || ! shot.id ) {
			fail( 'every screenshot needs an "id".' );
		}

		if ( ids.has( shot.id ) ) {
			fail( `duplicate screenshot ID "${ shot.id }".` );
		}

		ids.add( shot.id );

		if ( ! SHOT_TYPES.includes( shot.type ) ) {
			fail(
				`screenshot "${ shot.id }" has an invalid type, use one of: ${ SHOT_TYPES.join(
					', '
				) }.`
			);
		}

		if ( typeof shot.url !== 'string' || ! shot.url.startsWith( '/' ) ) {
			fail(
				`screenshot "${ shot.id }" needs a "url" starting with "/".`
			);
		}

		for ( const action of shot.actions ?? [] ) {
			if ( ! ACTIONS.some( ( key ) => key in action ) ) {
				fail(
					`screenshot "${ shot.id }" has an invalid action, use one of: ${ ACTIONS.join(
						', '
					) }.`
				);
			}
		}
	}

	return {
		blockedHosts: raw.blockedHosts ?? [],
		css: raw.css ?? DEFAULTS.css,
		file,
		locales: raw.locales ?? DEFAULTS.locales,
		name,
		output: raw.output ? resolvePath( raw.output, dir ) : null,
		php: raw.php ?? DEFAULTS.php,
		plugins,
		prefix: raw.prefix ?? DEFAULTS.prefix,
		readyPath: raw.readyPath ?? DEFAULTS.readyPath,
		seed,
		shots: raw.shots,
		title: raw.name ?? name,
		viewport: { ...DEFAULTS.viewport, ...raw.viewport },
		wp: raw.wp ?? DEFAULTS.wp,
	};
}

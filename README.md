# Screenshot Generator

Take localized product screenshots of WordPress plugins in [WordPress Playground](https://wordpress.org/playground/).

For every configuration and locale, a fresh Playground site is booted with the plugins mounted from your working copies. An optional seed script fills it with localized pseudo data. All screenshots get an identical resolution and SEO-friendly, localized file names.

## Requirements

- Node.js 20 or newer
- `npm install` (installs Playwright; if Chromium is missing, run `npx playwright install chromium`)

## Usage

```bash
node bin/screenshot-generator.mjs [options] <config...>
```

A config is either the name of a file in [configs/](configs/) without its extension (`.json`, `.js` or `.mjs`, looked up in this order), or a path to a configuration file. You can pass several configs, or use `--all` to run every config in `configs/`.

```bash
# all screenshots of Impressum Plus in all configured locales
node bin/screenshot-generator.mjs impressum-plus

# only two screenshots in German
node bin/screenshot-generator.mjs impressum-plus --locale de_DE --only settings-api,frontend-imprint

# list all configs, or the screenshot IDs of a config
node bin/screenshot-generator.mjs --list
node bin/screenshot-generator.mjs --list impressum-plus
```

| Option | Description |
| --- | --- |
| `--all` | Use all configurations in `configs/` |
| `--list` | List all configurations, or the screenshot IDs of the given configurations |
| `--locale <list>` | Comma-separated WordPress locales (default: from the config) |
| `--only <list>` | Comma-separated screenshot IDs (default: all) |
| `--out <dir>` | Output base directory (default: `screenshots`) |
| `--prefix <text>` | Prefix for every file name, e.g. `impressum-plus-` |
| `--width <px>`, `--height <px>`, `--scale <factor>` | Viewport (default: from the config, or 1440 × 900 at 2×) |
| `--port <port>` | Playground port (default: 9400) |
| `--wp <version>`, `--php <version>` | WordPress and PHP version (default: from the config, or `latest` and `8.3`) |
| `--headed` | Show the browser window |
| `--verbose` | Print the Playground output |

Screenshots are saved as `<out>/<config>/<language>/<prefix><name>.png`. If a config defines `output` and `--out` is not given, they are saved as `<output>/<language>/<prefix><name>.png`.

## Configuration

A configuration is a JSON file or a JavaScript module (`.js` or `.mjs`). Relative paths in a configuration are resolved against the directory of the configuration file; `~/` is resolved to your home directory.

A JavaScript configuration default-exports the configuration object, or a (possibly async) function returning it. This is useful to compute values, e.g. to share page IDs between URLs:

```js
const PAGE = { imprint: 1001 };

export default {
	name: 'My Plugin',
	plugins: [ { path: '../../plugins/my-plugin' } ],
	readyPath: `/?page_id=${ PAGE.imprint }`,
	shots: [
		{
			id: 'frontend-imprint',
			names: { de: 'frontend-impressum', en: 'frontend-imprint' },
			type: 'frontend',
			url: `/?page_id=${ PAGE.imprint }`,
		},
	],
};
```

A JSON configuration looks like this:

```json
{
	"name": "My Plugin",
	"plugins": [ { "path": "../../plugins/my-plugin" } ],
	"seed": "my-plugin/seed.php",
	"blockedHosts": [ "example.com" ],
	"locales": [ "en_US", "de_DE" ],
	"readyPath": "/?page_id=1001",
	"shots": [
		{
			"id": "frontend-page",
			"names": { "de": "frontend-seite", "en": "frontend-page" },
			"type": "frontend",
			"url": "/?page_id=1001"
		}
	]
}
```

| Key | Description |
| --- | --- |
| `name` | Display name (default: the file name) |
| `plugins` | Plugins to mount and activate. Each entry is a path or an object with `path`, optional `slug` (default: directory name), `file` (default: `<slug>.php`) and `activate` (default: `true`). |
| `seed` | PHP script that is run once after the plugins have been activated. WordPress is already loaded; the locale is available as `SCREENSHOT_GENERATOR['locale']`. All files next to the seed script are available, too. |
| `blockedHosts` | Hosts (including their subdomains) that requests are blocked for, e.g. update or license servers that are not reachable from Playground |
| `locales` | WordPress locales (default: `["en_US"]`) |
| `readyPath` | Path that must respond with HTTP 200 before screenshots are taken, e.g. a page created by the seed script (default: `/`) |
| `output` | Output directory (default: `screenshots/<config>`) |
| `prefix` | Prefix for every file name |
| `viewport` | `width`, `height` and `scale` |
| `wp`, `php` | WordPress and PHP version |
| `css` | Additional styles injected into every page and frame before taking a screenshot |
| `shots` | Screenshot definitions, see below |

### Screenshots

| Key | Description |
| --- | --- |
| `id` | Unique ID, used with `--only` |
| `names` | File name per language code (e.g. `de`, `en`). Falls back to `en`, then to the ID. |
| `type` | `frontend` (logged out), `admin` (logged in) or `editor` (logged in, block editor) |
| `url` | Path starting with `/` |
| `description` | Optional note, not used by the tool |
| `block` | `editor` only: name of the block to select, its settings are shown in the sidebar |
| `panel` | `editor` only: document sidebar panel to open, if no block is selected |
| `waitFor` | Selector or list of selectors that must be visible |
| `waitForDetached` | Selector or list of selectors that must be removed, e.g. a loading fallback |
| `actions` | Actions to run before taking the screenshot (nothing is saved): `{ "check": selector }`, `{ "uncheck": selector }`, `{ "click": selector }`, `{ "hover": selector }`, `{ "fill": selector, "value": text }`, `{ "select": selector, "value": option }`, `{ "press": key }`, `{ "wait": milliseconds }` |
| `fullPage` | Capture the full scrollable page instead of the viewport |

### Environment

Every site is prepared by [php/setup.php](php/setup.php) before the seed script runs:

- the admin user uses the site language
- welcome guides and the pattern modal of the block editor are disabled
- a must-use plugin ([php/mu-plugin.php](php/mu-plugin.php)) blocks requests to `blockedHosts`, removes admin notices, hides the admin bar and its update indicator

The admin user is `admin` with the password `password`, as provided by Playground.

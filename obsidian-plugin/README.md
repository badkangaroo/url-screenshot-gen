# URL Screen Snapper for Obsidian

An Obsidian plugin that captures screenshots of URLs found in your markdown links. Right-click a link like `[Replit](https://replit.com)`, and the plugin takes a full-page screenshot plus configurable thumbnails, saving them next to your note and inserting image references automatically.

## Requirements

- **Obsidian Desktop** (not mobile -- uses Node.js APIs)
- **Node.js** v18+ installed on your system
- **Google Chrome** or **Chromium** installed on your system

### Installing Chrome/Chromium

The plugin requires a browser to capture screenshots. If you don't have one installed, or if the plugin can't find it:

1. **Install Chrome**: Download and install from [google.com/chrome](https://www.google.com/chrome/).
2. **Find the Executable Path**:
   - **macOS**: Usually `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`
   - **Windows**: Usually `C:\Program Files\Google\Chrome\Application\chrome.exe`
   - **Linux**: Usually `/usr/bin/google-chrome`
3. **Configure the Plugin**: In Obsidian, go to **Settings > URL Screen Snapper** and paste the path into the **Executable Path** field.

## Installation

### Manual install (recommended for now)

1. Clone or download this repo.

2. Install dependencies and build:

   ```bash
   cd obsidian-plugin
   npm install
   npm run build
   ```

3. Copy the following files into your vault's plugin folder:

   ```
   <your-vault>/.obsidian/plugins/url-screen-snapper/
   ├── main.js
   ├── manifest.json
   ```

4. Open Obsidian, go to **Settings > Community plugins**, and enable **URL Screen Snapper**.

5. (Optional) If the plugin has trouble finding your browser, go to **Settings > URL Screen Snapper** and set the **Executable Path** (see Configuration below).

## Usage

1. In any note, write a markdown link:

   ```markdown
   [Replit](https://replit.com)
   ```

2. Place your cursor on the link.

3. **Right-click** and select **"URL Screen Snapper: Capture Screenshot"**,
   or use the **Command Palette** (`Ctrl/Cmd + P`) and search for "Capture screenshot of URL under cursor".

4. The plugin will:
   - Launch a headless browser
   - Navigate to the URL at 1600x1200 (configurable)
   - Save a full-size screenshot next to your `.md` file
   - Generate thumbnails (640x480 and 96x64 by default)
   - Insert markdown image references after the link

### Before

```markdown
[Replit](https://replit.com)
```

### After

```markdown
[Replit](https://replit.com)

![Replit screenshot](./replit.com-screensnap.png)

![Replit thumbnail](./replit.com-screensnap-640x480.png)

![Replit thumbnail](./replit.com-screensnap-96x64.png)
```

## Configuration

Open **Settings > URL Screen Snapper** in Obsidian to configure:

| Setting | Default | Description |
|---|---|---|
| Executable Path | `(empty)` | Path to your Chrome/Chromium executable (e.g., `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` on macOS) |
| Viewport Width | `1600` | Browser viewport width in pixels |
| Viewport Height | `1200` | Browser viewport height in pixels |
| Image Format | `png` | Output format: `png`, `webp`, or `jpeg` |
| Timeout | `30000` | Page load timeout in milliseconds |
| Thumbnails | (see below) | JSON array of thumbnail definitions |

### Default thumbnails

```json
[
  { "width": 640, "height": 480, "suffix": "-640x480" },
  { "width": 96, "height": 64, "suffix": "-96x64" }
]
```

Each entry generates a resized copy of the full screenshot. You can add, remove, or modify entries:

```json
[
  { "width": 1280, "height": 960, "suffix": "-1280x960" },
  { "width": 640, "height": 480, "suffix": "-640x480" },
  { "width": 320, "height": 240, "suffix": "-320x240" },
  { "width": 96, "height": 64, "suffix": "-96x64" }
]
```

Set to `[]` to disable thumbnail generation.

## Output files

All images are saved in the same directory as the note being edited. File naming follows this pattern:

| URL | Full screenshot | Thumbnail |
|---|---|---|
| `https://replit.com` | `replit.com-screensnap.png` | `replit.com-screensnap-640x480.png` |
| `https://github.com/obsidian` | `github.com-obsidian-screensnap.png` | `github.com-obsidian-screensnap-640x480.png` |

## Development

```bash
cd obsidian-plugin

# Install deps
npm install

# Watch mode (auto-rebuild on changes)
npm run dev

# Production build
npm run build
```

For fast iteration, install the [Hot Reload](https://github.com/pjeby/hot-reload) community plugin -- it detects changes to `main.js` and reloads the plugin without restarting Obsidian.

## Related

This plugin is the Obsidian counterpart to the [URL Screen Snapper VSCode extension](../README.md) in this same repo.

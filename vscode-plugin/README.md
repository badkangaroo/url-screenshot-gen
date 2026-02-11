# URL Screen Snapper

A VSCode extension that captures screenshots of URLs found in markdown links. Right-click a markdown link like `[Replit](https://replit.com)`, and the extension will screenshot the page, generate thumbnails, and insert image references into your document.

## Installation

### From VSIX (local install)

1. Clone or download this repository.
2. Install dependencies and compile:
   ```bash
   npm install
   npm run compile
   ```
3. Package the extension:
   ```bash
   npm run package
   ```
4. Install the `.vsix` file in VSCode:
   ```bash
   code --install-extension urlscreensnapper-0.1.0.vsix
   ```
   Or in VSCode: **Extensions** sidebar > `...` menu > **Install from VSIX...** and select the file.

### Prerequisites

The extension uses [Puppeteer](https://pptr.dev/) (headless Chrome) for screenshots and [Sharp](https://sharp.pixelplumbing.com/) for thumbnail generation. These are bundled as dependencies and installed automatically with `npm install`.

A Chromium browser will be downloaded by Puppeteer on first install (~170 MB).

## Usage

1. Open a markdown (`.md`) file in VSCode.
2. Place your cursor on a markdown link, e.g.:
   ```markdown
   [Replit](https://replit.com)
   ```
3. **Right-click** and select **"URL Screen Snapper: Capture Screenshot"** from the context menu.
4. The extension will:
   - Open the URL in a headless browser at 1600x1200
   - Save a full-size screenshot next to your `.md` file
   - Generate 640x480 and 96x64 thumbnails
   - Insert markdown image references after the link

After capture, your markdown will look like:

```markdown
[Replit](https://replit.com)

![Replit screenshot](./replit.com-screensnap.png)

![Replit thumbnail](./replit.com-screensnap-640x480.png)

![Replit thumbnail](./replit.com-screensnap-96x64.png)
```

You can also trigger the command from the **Command Palette** (`Cmd+Shift+P` / `Ctrl+Shift+P`) by searching for **"URL Screen Snapper: Capture Screenshot"**.

## Configuration

Settings can be defined in two places. The `.urlScreenSnapper` file takes priority over VSCode settings.

### Option 1: `.urlScreenSnapper` file (per-project)

Create a `.urlScreenSnapper` file in your workspace root:

```json
{
  "viewport": {
    "width": 1600,
    "height": 1200
  },
  "thumbnails": [
    { "width": 640, "height": 480, "suffix": "-640x480" },
    { "width": 96, "height": 64, "suffix": "-96x64" }
  ],
  "format": "png",
  "timeout": 30000
}
```

### Option 2: VSCode Settings (`settings.json`)

```json
{
  "urlScreenSnapper.viewport": { "width": 1920, "height": 1080 },
  "urlScreenSnapper.thumbnails": [
    { "width": 640, "height": 480, "suffix": "-640x480" },
    { "width": 96, "height": 64, "suffix": "-96x64" }
  ],
  "urlScreenSnapper.format": "webp",
  "urlScreenSnapper.timeout": 30000
}
```

### Settings Reference

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `viewport` | `object` | `{ width: 1600, height: 1200 }` | Browser viewport dimensions for the full-size capture |
| `thumbnails` | `array` | `[{ width: 640, height: 480, suffix: "-640x480" }, { width: 96, height: 64, suffix: "-96x64" }]` | Thumbnail sizes to generate. Each entry needs `width`, `height`, and `suffix` |
| `format` | `string` | `"png"` | Output image format: `"png"`, `"webp"`, or `"jpeg"` |
| `timeout` | `number` | `30000` | Page load timeout in milliseconds |

### Customizing Thumbnails

You can add, remove, or change thumbnail sizes. For example, to only generate a single small thumbnail:

```json
{
  "thumbnails": [
    { "width": 200, "height": 150, "suffix": "-thumb" }
  ]
}
```

To disable thumbnails entirely, set an empty array:

```json
{
  "thumbnails": []
}
```

## Output Files

All images are saved in the same directory as the markdown file being edited. Filenames are derived from the URL's hostname:

| URL | Full Image | Thumbnails |
|-----|-----------|------------|
| `https://replit.com` | `replit.com-screensnap.png` | `replit.com-screensnap-640x480.png`, `replit.com-screensnap-96x64.png` |
| `https://github.com/microsoft/vscode` | `github.com-microsoft-vscode-screensnap.png` | `github.com-microsoft-vscode-screensnap-640x480.png`, ... |

## Development

```bash
# Install dependencies
npm install

# Compile TypeScript
npm run compile

# Watch mode (recompile on changes)
npm run watch

# Package as .vsix
npm run package
```

## License

MIT

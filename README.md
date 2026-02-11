# URL Screen Snapper

![License](https://img.shields.io/github/license/badkangaroo/url-screenshot-gen)
![Stars](https://img.shields.io/github/stars/badkangaroo/url-screenshot-gen?style=social)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)

Capture screenshots of URLs found in markdown links and insert image references automatically. Available as both a **VSCode extension** and an **Obsidian plugin**.

## Overview

Place your cursor on a markdown link like `[Replit](https://replit.com)`, trigger the command, and the tool will:

1. Open the URL in a headless browser at 1600x1200
2. Save a full-size screenshot next to your file
3. Generate 640x480 and 96x64 thumbnails
4. Insert markdown image references into your document

```markdown
[Replit](https://replit.com)

![Replit screenshot](./replit.com-screensnap.png)

![Replit thumbnail](./replit.com-screensnap-640x480.png)

![Replit thumbnail](./replit.com-screensnap-96x64.png)
```

## Versions

| Platform | Directory | Details |
|----------|-----------|---------|
| **VSCode** | [`vscode-plugin/`](./vscode-plugin/) | Right-click context menu on markdown links, VSCode settings + `.urlScreenSnapper` config file |
| **Obsidian** | [`obsidian-plugin/`](./obsidian-plugin/) | Editor context menu + command palette, Obsidian settings tab |

See each directory's `README.md` for installation and usage instructions.

## Configuration

Both versions support the same core settings:

| Setting | Default | Description |
|---------|---------|-------------|
| `viewport` | `1600 x 1200` | Browser viewport dimensions for full-size capture |
| `thumbnails` | `640x480`, `96x64` | Sizes to generate after the full screenshot |
| `format` | `png` | Output format: `png`, `webp`, or `jpeg` |
| `timeout` | `30000` | Page load timeout in milliseconds |

## Requirements

Both versions require [Puppeteer](https://pptr.dev/) (headless Chrome) and [Sharp](https://sharp.pixelplumbing.com/) to be installed. A Chromium browser (~170 MB) is downloaded automatically by Puppeteer on first install.

## License

MIT

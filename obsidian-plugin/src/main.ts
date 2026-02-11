import {
  Plugin,
  Menu,
  Editor,
  MarkdownView,
  Notice,
  PluginSettingTab,
  App,
  Setting,
} from "obsidian";
import * as path from "path";
import * as fs from "fs";

// ── Types ──────────────────────────────────────────────────────────────

interface ThumbnailConfig {
  width: number;
  height: number;
  suffix: string;
}

interface ScreenSnapperSettings {
  viewport: { width: number; height: number };
  thumbnails: ThumbnailConfig[];
  format: "png" | "webp" | "jpeg";
  timeout: number;
  executablePath: string;
}

const DEFAULT_SETTINGS: ScreenSnapperSettings = {
  viewport: { width: 1600, height: 1200 },
  thumbnails: [
    { width: 640, height: 480, suffix: "-640x480" },
    { width: 96, height: 64, suffix: "-96x64" },
  ],
  format: "png",
  timeout: 30000,
  executablePath: "",
};

// ── Utilities ──────────────────────────────────────────────────────────

function urlToFilename(url: string): string {
  try {
    const parsed = new URL(url);
    let name = parsed.hostname.replace(/^www\./, "");
    if (parsed.pathname && parsed.pathname !== "/") {
      name += parsed.pathname.replace(/\//g, "-").replace(/-$/, "");
    }
    return name.replace(/[^a-zA-Z0-9._-]/g, "-");
  } catch {
    return url.replace(/[^a-zA-Z0-9._-]/g, "-");
  }
}

/**
 * Extract a markdown link [label](url) at the cursor position in the given line.
 */
function extractMarkdownLink(
  lineText: string,
  cursorCh: number
): { label: string; url: string; startCh: number; endCh: number } | null {
  const linkRegex = /\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(lineText)) !== null) {
    const startCh = match.index;
    const endCh = match.index + match[0].length;
    if (cursorCh >= startCh && cursorCh <= endCh) {
      return { label: match[1], url: match[2], startCh, endCh };
    }
  }
  return null;
}

// ── Screenshot capture ─────────────────────────────────────────────────

async function captureScreenshot(
  url: string,
  outputPath: string,
  settings: ScreenSnapperSettings
): Promise<void> {
  const puppeteer = require("puppeteer-core");

  const launchOptions: any = {
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  };

  if (settings.executablePath) {
    launchOptions.executablePath = settings.executablePath;
  }

  let browser;
  try {
    browser = await puppeteer.launch(launchOptions);
  } catch (err) {
    throw new Error(
      `Failed to launch browser. If you don't have Chrome installed, please set the "Executable Path" in settings. Error: ${err.message}`
    );
  }

  try {
    const page = await browser.newPage();
    await page.setViewport({
      width: settings.viewport.width,
      height: settings.viewport.height,
    });

    await page.goto(url, {
      waitUntil: "networkidle2",
      timeout: settings.timeout,
    });

    // Brief pause for late-loading content
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const opts: Record<string, unknown> = {
      path: outputPath,
      type:
        settings.format === "jpeg"
          ? "jpeg"
          : settings.format === "webp"
            ? "webp"
            : "png",
    };
    if (settings.format === "jpeg") {
      opts.quality = 90;
    }

    await page.screenshot(opts);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function generateThumbnails(
  sourcePath: string,
  destDir: string,
  baseName: string,
  settings: ScreenSnapperSettings
): Promise<string[]> {
  const Jimp = require("jimp");
  const ext = `.${settings.format === "jpeg" ? "jpg" : settings.format}`;
  const generated: string[] = [];

  const image = await Jimp.read(sourcePath);

  for (const thumb of settings.thumbnails) {
    const filename = `${baseName}${thumb.suffix}${ext}`;
    const thumbPath = path.join(destDir, filename);

    // Jimp's cover(w, h) is equivalent to sharp's fit: 'cover'
    await image
      .clone()
      .cover(thumb.width, thumb.height)
      .writeAsync(thumbPath);

    generated.push(filename);
  }

  return generated;
}

// ── Settings Tab ───────────────────────────────────────────────────────

class ScreenSnapperSettingTab extends PluginSettingTab {
  plugin: UrlScreenSnapperPlugin;

  constructor(app: App, plugin: UrlScreenSnapperPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "URL Screen Snapper Settings" });

    // ── Browser ────────────────────────────────────────────────────
    containerEl.createEl("h3", { text: "Browser" });

    new Setting(containerEl)
      .setName("Executable Path")
      .setDesc("Path to your Chrome/Chromium executable (optional if in your PATH).")
      .addText((text) =>
        text
          .setPlaceholder("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
          .setValue(this.plugin.settings.executablePath)
          .onChange(async (value) => {
            this.plugin.settings.executablePath = value;
            await this.plugin.saveSettings();
          })
      );

    // ── Viewport ───────────────────────────────────────────────────
    containerEl.createEl("h3", { text: "Viewport" });

    new Setting(containerEl)
      .setName("Width")
      .setDesc("Viewport width in pixels for the full screenshot.")
      .addText((text) =>
        text
          .setPlaceholder("1600")
          .setValue(String(this.plugin.settings.viewport.width))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n > 0) {
              this.plugin.settings.viewport.width = n;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Height")
      .setDesc("Viewport height in pixels for the full screenshot.")
      .addText((text) =>
        text
          .setPlaceholder("1200")
          .setValue(String(this.plugin.settings.viewport.height))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n > 0) {
              this.plugin.settings.viewport.height = n;
              await this.plugin.saveSettings();
            }
          })
      );

    // ── Format ─────────────────────────────────────────────────────
    new Setting(containerEl)
      .setName("Image format")
      .setDesc("Output format for screenshots and thumbnails.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("png", "PNG")
          .addOption("webp", "WebP")
          .addOption("jpeg", "JPEG")
          .setValue(this.plugin.settings.format)
          .onChange(async (value) => {
            this.plugin.settings.format = value as "png" | "webp" | "jpeg";
            await this.plugin.saveSettings();
          })
      );

    // ── Timeout ────────────────────────────────────────────────────
    new Setting(containerEl)
      .setName("Timeout (ms)")
      .setDesc("How long to wait for a page to load before giving up.")
      .addText((text) =>
        text
          .setPlaceholder("30000")
          .setValue(String(this.plugin.settings.timeout))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n > 0) {
              this.plugin.settings.timeout = n;
              await this.plugin.saveSettings();
            }
          })
      );

    // ── Thumbnails ─────────────────────────────────────────────────
    containerEl.createEl("h3", { text: "Thumbnails" });
    containerEl.createEl("p", {
      text: "Configure the thumbnail sizes generated after the full screenshot. Edit the JSON below.",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("Thumbnail definitions (JSON)")
      .setDesc(
        'Array of { "width": number, "height": number, "suffix": string }'
      )
      .addTextArea((textarea) =>
        textarea
          .setPlaceholder('[{ "width": 640, "height": 480, "suffix": "-640x480" }]')
          .setValue(JSON.stringify(this.plugin.settings.thumbnails, null, 2))
          .onChange(async (value) => {
            try {
              const parsed = JSON.parse(value);
              if (Array.isArray(parsed)) {
                this.plugin.settings.thumbnails = parsed;
                await this.plugin.saveSettings();
              }
            } catch {
              // Ignore invalid JSON while user is typing
            }
          })
      );
  }
}

// ── Plugin ─────────────────────────────────────────────────────────────

export default class UrlScreenSnapperPlugin extends Plugin {
  settings: ScreenSnapperSettings = DEFAULT_SETTINGS;

  async onload() {
    await this.loadSettings();

    // Register command (also available from command palette)
    this.addCommand({
      id: "capture-screenshot",
      name: "Capture screenshot of URL under cursor",
      editorCallback: (editor: Editor, view: MarkdownView) => {
        this.handleCapture(editor, view);
      },
    });

    // Right-click context menu
    this.registerEvent(
      this.app.workspace.on(
        "editor-menu",
        (menu: Menu, editor: Editor, view: MarkdownView) => {
          const cursor = editor.getCursor();
          const lineText = editor.getLine(cursor.line);
          const link = extractMarkdownLink(lineText, cursor.ch);

          if (link) {
            menu.addItem((item) => {
              item
                .setTitle("URL Screen Snapper: Capture Screenshot")
                .setIcon("lucide-camera")
                .onClick(() => this.handleCapture(editor, view));
            });
          }
        }
      )
    );

    // Settings tab
    this.addSettingTab(new ScreenSnapperSettingTab(this.app, this));
  }

  async loadSettings() {
    const data = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /**
   * Resolve the absolute path of the vault root on disk.
   */
  private getVaultBasePath(): string {
    // Obsidian exposes the vault adapter which has a basePath on desktop
    return (this.app.vault.adapter as any).basePath;
  }

  private async handleCapture(editor: Editor, view: MarkdownView) {
    const cursor = editor.getCursor();
    const lineText = editor.getLine(cursor.line);
    const link = extractMarkdownLink(lineText, cursor.ch);

    if (!link) {
      new Notice(
        "URL Screen Snapper: Place your cursor on a markdown link [text](https://...)"
      );
      return;
    }

    const file = view.file;
    if (!file) {
      new Notice("URL Screen Snapper: No active file.");
      return;
    }

    const vaultBase = this.getVaultBasePath();
    const fileDir = path.dirname(path.join(vaultBase, file.path));
    const baseName = urlToFilename(link.url) + "-screensnap";
    const ext = `.${this.settings.format === "jpeg" ? "jpg" : this.settings.format}`;
    const fullFilename = `${baseName}${ext}`;
    const fullPath = path.join(fileDir, fullFilename);

    new Notice(`Capturing screenshot of ${link.url}...`);

    try {
      // Capture full screenshot
      await captureScreenshot(link.url, fullPath, this.settings);

      // Generate thumbnails
      const thumbFilenames = await generateThumbnails(
        fullPath,
        fileDir,
        baseName,
        this.settings
      );

      // Insert markdown image references after the link
      const endOfLink = { line: cursor.line, ch: link.endCh };

      let imageMarkdown = `\n\n![${link.label} screenshot](./${fullFilename})`;
      for (const thumbFile of thumbFilenames) {
        imageMarkdown += `\n\n![${link.label} thumbnail](./${thumbFile})`;
      }

      editor.replaceRange(imageMarkdown, endOfLink);

      const totalImages = 1 + thumbFilenames.length;
      new Notice(
        `URL Screen Snapper: Captured ${totalImages} image(s) for ${link.url}`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      new Notice(`URL Screen Snapper error: ${message}`);
    }
  }
}

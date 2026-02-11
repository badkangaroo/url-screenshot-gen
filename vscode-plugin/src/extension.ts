import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

interface ThumbnailConfig {
  width: number;
  height: number;
  suffix: string;
}

interface ScreenSnapperConfig {
  viewport: { width: number; height: number };
  thumbnails: ThumbnailConfig[];
  format: 'png' | 'webp' | 'jpeg';
  timeout: number;
}

function getConfig(): ScreenSnapperConfig {
  const wsConfig = vscode.workspace.getConfiguration('urlScreenSnapper');

  // Check for .urlScreenSnapper file in workspace root
  let fileConfig: Partial<ScreenSnapperConfig> = {};
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (workspaceFolders) {
    const configPath = path.join(workspaceFolders[0].uri.fsPath, '.urlScreenSnapper');
    if (fs.existsSync(configPath)) {
      try {
        fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      } catch {
        // Ignore malformed config file
      }
    }
  }

  return {
    viewport: fileConfig.viewport ?? wsConfig.get('viewport', { width: 1600, height: 1200 }),
    thumbnails: fileConfig.thumbnails ?? wsConfig.get('thumbnails', [
      { width: 640, height: 480, suffix: '-640x480' },
      { width: 96, height: 64, suffix: '-96x64' },
    ]),
    format: fileConfig.format ?? wsConfig.get('format', 'png'),
    timeout: fileConfig.timeout ?? wsConfig.get('timeout', 30000),
  };
}

/**
 * Extract markdown link at cursor position.
 * Looks for [text](url) pattern on the current line.
 */
function extractMarkdownLink(
  document: vscode.TextDocument,
  position: vscode.Position
): { label: string; url: string; range: vscode.Range } | null {
  const line = document.lineAt(position.line);
  const text = line.text;

  // Match all [label](url) on this line and find the one the cursor is inside
  const linkRegex = /\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(text)) !== null) {
    const startChar = match.index;
    const endChar = match.index + match[0].length;

    if (position.character >= startChar && position.character <= endChar) {
      return {
        label: match[1],
        url: match[2],
        range: new vscode.Range(
          position.line, startChar,
          position.line, endChar
        ),
      };
    }
  }

  return null;
}

/**
 * Sanitize a URL into a safe filename component.
 */
function urlToFilename(url: string): string {
  try {
    const parsed = new URL(url);
    // Use hostname, strip www.
    let name = parsed.hostname.replace(/^www\./, '');
    // Append path, replacing slashes
    if (parsed.pathname && parsed.pathname !== '/') {
      name += parsed.pathname.replace(/\//g, '-').replace(/-$/, '');
    }
    // Clean up any remaining problematic chars
    name = name.replace(/[^a-zA-Z0-9._-]/g, '-');
    return name;
  } catch {
    return url.replace(/[^a-zA-Z0-9._-]/g, '-');
  }
}

async function captureScreenshot(
  url: string,
  outputPath: string,
  config: ScreenSnapperConfig
): Promise<void> {
  // Dynamic import to avoid loading puppeteer until needed
  const puppeteer = require('puppeteer');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({
      width: config.viewport.width,
      height: config.viewport.height,
    });

    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: config.timeout,
    });

    // Small delay for any late-loading content
    await new Promise(resolve => setTimeout(resolve, 1000));

    const screenshotOptions: Record<string, unknown> = {
      path: outputPath,
      type: config.format === 'jpeg' ? 'jpeg' : config.format === 'webp' ? 'webp' : 'png',
    };

    if (config.format === 'jpeg') {
      screenshotOptions.quality = 90;
    }

    await page.screenshot(screenshotOptions);
  } finally {
    await browser.close();
  }
}

async function generateThumbnails(
  sourcePath: string,
  basePath: string,
  baseName: string,
  config: ScreenSnapperConfig
): Promise<string[]> {
  const sharp = require('sharp');
  const ext = `.${config.format === 'jpeg' ? 'jpg' : config.format}`;
  const generated: string[] = [];

  for (const thumb of config.thumbnails) {
    const thumbFilename = `${baseName}${thumb.suffix}${ext}`;
    const thumbPath = path.join(basePath, thumbFilename);

    await sharp(sourcePath)
      .resize(thumb.width, thumb.height, { fit: 'cover' })
      .toFile(thumbPath);

    generated.push(thumbFilename);
  }

  return generated;
}

async function handleCaptureCommand(editor: vscode.TextEditor): Promise<void> {
  const document = editor.document;
  const position = editor.selection.active;

  // Extract the markdown link at cursor
  const link = extractMarkdownLink(document, position);
  if (!link) {
    vscode.window.showWarningMessage(
      'URL Screen Snapper: Place your cursor on a markdown link [text](https://...)'
    );
    return;
  }

  const config = getConfig();
  const dirPath = path.dirname(document.uri.fsPath);
  const baseName = urlToFilename(link.url) + '-screensnap';
  const ext = `.${config.format === 'jpeg' ? 'jpg' : config.format}`;
  const fullFilename = `${baseName}${ext}`;
  const fullPath = path.join(dirPath, fullFilename);

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `Capturing screenshot of ${link.url}...`,
      cancellable: false,
    },
    async (progress) => {
      try {
        // Step 1: Capture full screenshot
        progress.report({ message: 'Taking screenshot...' });
        await captureScreenshot(link.url, fullPath, config);

        // Step 2: Generate thumbnails
        progress.report({ message: 'Generating thumbnails...' });
        const thumbFilenames = await generateThumbnails(fullPath, dirPath, baseName, config);

        // Step 3: Insert markdown image reference after the link
        progress.report({ message: 'Inserting image reference...' });
        await editor.edit((editBuilder) => {
          const insertPosition = new vscode.Position(link.range.end.line, link.range.end.character);

          // Build the image markdown
          // Use the smallest thumbnail for inline display, link to full image
          let imageMarkdown = `\n\n![${link.label} screenshot](./${fullFilename})`;

          if (thumbFilenames.length > 0) {
            imageMarkdown += '\n';
            for (const thumbFile of thumbFilenames) {
              imageMarkdown += `\n![${link.label} thumbnail](./${thumbFile})`;
            }
          }

          editBuilder.insert(insertPosition, imageMarkdown);
        });

        const totalImages = 1 + thumbFilenames.length;
        vscode.window.showInformationMessage(
          `URL Screen Snapper: Captured ${totalImages} image(s) for ${link.url}`
        );
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        vscode.window.showErrorMessage(`URL Screen Snapper: ${message}`);
      }
    }
  );
}

export function activate(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerTextEditorCommand(
    'urlScreenSnapper.captureScreenshot',
    handleCaptureCommand
  );

  context.subscriptions.push(disposable);

  console.log('URL Screen Snapper extension activated');
}

export function deactivate(): void {
  // Nothing to clean up
}

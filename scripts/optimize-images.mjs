import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const projectRoot = process.cwd();
const sourceRoot = path.join(projectRoot, 'src');
const outputDir = path.join(projectRoot, 'public', 'images', 'optimized');

const rasterUrlRegex = /https?:\/\/[^\s"')]+\.(?:jpg|jpeg|png)(?:\?[^\s"')]+)?/gi;
const textFileExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.astro', '.json', '.md']);
const ignoredDirs = new Set(['node_modules', '.git', 'dist', '.astro', 'upload-package', 'public/images/optimized']);

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  return result;
}

function hasCommand(command) {
  const result = run('which', [command]);
  return result.status === 0;
}

function hashUrl(url) {
  return crypto.createHash('sha1').update(url).digest('hex').slice(0, 12);
}

function extensionFromUrl(url) {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.jpeg')) return '.jpeg';
  if (clean.endsWith('.jpg')) return '.jpg';
  if (clean.endsWith('.png')) return '.png';
  return '.img';
}

async function collectTextFiles(dir, out = []) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (ignoredDirs.has(entry.name)) continue;
      await collectTextFiles(fullPath, out);
      continue;
    }
    if (!textFileExtensions.has(path.extname(entry.name))) continue;
    out.push(fullPath);
  }
  return out;
}

async function main() {
  if (!hasCommand('curl')) {
    throw new Error('Missing required command: curl');
  }
  if (!hasCommand('cwebp')) {
    throw new Error('Missing required command: cwebp');
  }

  await fs.mkdir(outputDir, { recursive: true });

  const files = await collectTextFiles(sourceRoot);
  const urlSet = new Set();
  const fileContents = new Map();

  for (const file of files) {
    const content = await fs.readFile(file, 'utf8');
    fileContents.set(file, content);
    const matches = content.match(rasterUrlRegex) || [];
    for (const url of matches) {
      if (url.includes('picsum.photos')) continue;
      urlSet.add(url);
    }
  }

  const urls = [...urlSet];
  let convertedCount = 0;

  for (const url of urls) {
    const hash = hashUrl(url);
    const downloadPath = path.join(outputDir, `${hash}${extensionFromUrl(url)}`);
    const webpPath = path.join(outputDir, `${hash}.webp`);

    try {
      await fs.access(webpPath);
      continue;
    } catch {
    }

    const curlResult = run('curl', ['-L', '--silent', '--show-error', '--fail', '--output', downloadPath, url]);
    if (curlResult.status !== 0) {
      console.warn(`skip download: ${url}`);
      continue;
    }

    const cwebpResult = run('cwebp', ['-quiet', '-q', '78', downloadPath, '-o', webpPath]);
    try {
      await fs.unlink(downloadPath);
    } catch {
    }

    if (cwebpResult.status !== 0) {
      console.warn(`skip convert: ${url}`);
      continue;
    }

    convertedCount += 1;
  }

  let rewrittenFiles = 0;
  for (const [file, original] of fileContents.entries()) {
    const replaced = original.replace(rasterUrlRegex, (match) => {
      if (match.includes('picsum.photos')) return match;
      return `/images/optimized/${hashUrl(match)}.webp`;
    });
    if (replaced !== original) {
      await fs.writeFile(file, replaced, 'utf8');
      rewrittenFiles += 1;
    }
  }

  console.log(`remote raster URLs found: ${urls.length}`);
  console.log(`newly converted to webp: ${convertedCount}`);
  console.log(`files rewritten: ${rewrittenFiles}`);
  console.log(`output directory: ${outputDir}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

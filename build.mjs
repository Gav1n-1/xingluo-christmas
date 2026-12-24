import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = join(root, 'dist');
const files = ['index.html', 'style.css', 'stars.js', 'music.js', 'christmas.mp3', 'phone.webp', 'sky.webp'];

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

for (const file of files) {
  await cp(join(root, file), join(outputDir, file));
}

console.log(`已生成静态网站：${files.join(', ')}`);

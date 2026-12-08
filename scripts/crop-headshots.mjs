import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';

const SRC = path.resolve('public/images/team');
const OUT = path.join(SRC, 'crops');

const PEOPLE = [
  { slug: 'ron-duong', headTop: 67, chin: 590, faceX: 485 },
  { slug: 'craig-elster', headTop: 75, chin: 578, faceX: 492 },
  { slug: 'david-moon', headTop: 73, chin: 515, faceX: 477 },
  { slug: 'mie-takenaka', headTop: 63, chin: 585, faceX: 530 },
];

const SHAPES = [
  { name: '4x3', aspect: 4 / 3, head: 0.7, top: 0.05, width: 960, height: 720 },
  { name: 'square', aspect: 1, head: 0.55, top: 0.06, width: 800, height: 800 },
];

fs.mkdirSync(OUT, { recursive: true });

for (const person of PEOPLE) {
  const file = path.join(SRC, `${person.slug}.webp`);
  const { width: W, height: H } = await sharp(file).metadata();
  for (const shape of SHAPES) {
    const cropH = Math.round((person.chin - person.headTop) / shape.head);
    const cropW = Math.round(cropH * shape.aspect);
    const top = Math.round(person.headTop - shape.top * cropH);
    if (cropW > W || top < 0 || top + cropH > H) {
      throw new Error(`${person.slug} ${shape.name}: the crop does not fit the photo (${cropW}x${cropH} at top ${top})`);
    }
    const left = Math.min(Math.max(Math.round(person.faceX - cropW / 2), 0), W - cropW);
    await sharp(file)
      .extract({ left, top, width: cropW, height: cropH })
      .resize(shape.width, shape.height)
      .webp({ quality: 84 })
      .toFile(path.join(OUT, `${person.slug}-${shape.name}.webp`));
    console.log(`${person.slug}-${shape.name}: ${cropW}x${cropH} at ${left},${top}`);
  }
}

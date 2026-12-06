const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const sharp = require('sharp');
const ApiError = require('./ApiError');

const directory = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../uploads'));
const formats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };
const namePattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.webp$/;

async function savePicture(file) {
  if (!file) return undefined;
  let bytes;
  try {
    const image = sharp(file.buffer, { limitInputPixels: 16777216, failOn: 'error' });
    const info = await image.metadata();
    if (info.format !== formats[file.mimetype] || (info.pages || 1) > 1) throw Error();
    bytes = await image.rotate().resize(640, 640, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  } catch {
    throw new ApiError(400, 'INVALID_IMAGE', 'Choose a readable, single-frame JPEG, PNG or WebP image up to 16 megapixels.');
  }
  const name = randomUUID() + '.webp';
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, name), bytes, { flag: 'wx', mode: 0o600 });
  return '/uploads/' + name;
}

async function removePicture(url, req) {
  if (!url || !url.startsWith('/uploads/')) return;
  const name = url.slice('/uploads/'.length);
  if (!namePattern.test(name)) return;
  try {
    await fs.unlink(path.join(directory, name));
  } catch (error) {
    if (error.code !== 'ENOENT') req.log('picture_cleanup_failed', { requestId: req.requestId });
  }
}

module.exports = { directory, namePattern, savePicture, removePicture };

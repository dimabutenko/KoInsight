import { KoReaderAnnotation } from '@koinsight/common/types/annotation';
import { KoReaderBook } from '@koinsight/common/types/book';
import { Device } from '@koinsight/common/types/device';
import { PageStat } from '@koinsight/common/types/page-stat';
import { ZipArchive } from 'archiver';
import express, { NextFunction, Request, Response, Router } from 'express';
import path from 'path';
import { BooksRepository } from '../books/books-repository';
import { CoversService } from '../books/covers/covers-service';
import { DeviceRepository } from '../devices/device-repository';
import { UploadService } from '../upload/upload-service';

// Router for KoInsight koreader plugin
const router = Router();

export const REQUIRED_PLUGIN_VERSION = '0.3.0';

const MAX_COVER_SIZE_BYTES = 10 * 1024 * 1024;
// The md5 becomes a file name
const MD5_PATTERN = /^[a-f0-9]{32}$/i;

const rejectOldPluginVersion = (req: Request, res: Response, next: NextFunction) => {
  // A cover upload has the image as its body, so it sends the version in the query
  const version = req.query.version ?? req.body?.version;

  if (!version || version !== REQUIRED_PLUGIN_VERSION) {
    res.status(400).json({
      error: `Unsupported plugin version. Version must be ${REQUIRED_PLUGIN_VERSION}. Please update your KOReader koinsight.koplugin`,
    });
    return;
  }

  next();
};

router.post('/device', rejectOldPluginVersion, async (req, res) => {
  const { id, model } = req.body;

  if (!id || !model) {
    res.status(400).json({ error: 'Missing device ID or model' });
    return;
  }

  const device: Device = { id, model };

  try {
    console.debug('Registering device:', device);
    await DeviceRepository.insertIfNotExists(device);
    res.status(200).json({ message: 'Device registered successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error registering device' });
  }
});

router.post('/import', rejectOldPluginVersion, async (req, res) => {
  const contentLength = req.headers['content-length'];
  console.warn(`[${req.method}] ${req.url} — Content-Length: ${contentLength || 'unknown'} bytes`);

  const koreaderBooks: KoReaderBook[] = req.body.books;
  const newPageStats: PageStat[] = req.body.stats;
  const annotations: Record<string, KoReaderAnnotation[]> = req.body.annotations || {};
  const deviceId: string | undefined = req.body.device_id; // For annotation sync path

  try {
    console.debug('Importing books:', koreaderBooks);
    console.debug('Importing page stats:', newPageStats);
    console.debug(
      'Importing annotations:',
      Object.keys(annotations).length,
      'books with annotations'
    );

    await UploadService.uploadStatisticData(koreaderBooks, newPageStats, annotations, deviceId);
    res.status(200).json({ message: 'Upload successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error importing data' });
  }
});

// TODO: implement check in koreader plugin
router.get('/health', rejectOldPluginVersion, async (_, res) => {
  res.status(200).json({ message: 'Plugin is healthy' });
});

/** Which of these books the plugin should send a cover for. */
router.post('/covers/wanted', rejectOldPluginVersion, async (req, res) => {
  const md5s: unknown = req.body.md5s;

  if (!Array.isArray(md5s)) {
    res.status(400).json({ error: 'Missing md5s' });
    return;
  }

  try {
    const known = new Set((await BooksRepository.getAll()).map((book) => book.md5));
    const candidates = md5s.filter(
      (md5): md5 is string => typeof md5 === 'string' && MD5_PATTERN.test(md5) && known.has(md5)
    );
    res.status(200).json({ wanted: await CoversService.withoutCover(candidates) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error checking covers' });
  }
});

const readCover = express.raw({ type: 'image/*', limit: MAX_COVER_SIZE_BYTES });

router.post('/covers/:md5', rejectOldPluginVersion, readCover, async (req, res) => {
  const md5 = String(req.params.md5);
  const data: unknown = req.body;
  const extension = Buffer.isBuffer(data) ? CoversService.imageExtension(data) : null;

  if (!MD5_PATTERN.test(md5) || !Buffer.isBuffer(data) || !extension) {
    res.status(400).json({ error: 'Expected a book md5 and a PNG, JPEG or GIF image' });
    return;
  }

  try {
    const book = await BooksRepository.getByMd5(md5);

    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }

    const saved = await CoversService.saveIfMissing(book, data, extension);
    res.status(200).json({ message: saved ? 'Cover uploaded' : 'Cover already exists' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error uploading cover' });
  }
});

router.get('/download', (_, res) => {
  const folderPath = path.join(__dirname, '../../../../', 'plugins');
  const archive = new ZipArchive({ zlib: { level: 9 } });

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename=koinsight.plugin.zip');

  archive.on('error', (err) => {
    console.error('Archive error:', err);
    res.status(500).send('Error creating zip');
  });

  // Pipe the archive directly to the response
  archive.pipe(res);

  // Add folder contents to the archive
  archive.directory(folderPath, false);

  archive.finalize();
});

// The plugin reads JSON; answer body parser errors in the same form
router.use((err: { type?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Cover too large' });
    return;
  }

  next(err);
});

export { router as kopluginRouter };

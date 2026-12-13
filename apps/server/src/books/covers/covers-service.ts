import { Book } from '@koinsight/common/types';
import { existsSync, mkdirSync, promises, rmSync } from 'fs';
import path from 'path';
import { appConfig } from '../../config';

/** The stored extension follows the content, not what the client claims. */
const IMAGE_SIGNATURES = [
  { extension: '.png', bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { extension: '.jpg', bytes: Buffer.from([0xff, 0xd8, 0xff]) },
  { extension: '.gif', bytes: Buffer.from('GIF8') },
];

export class CoversService {
  private static ensureDirectory() {
    if (!existsSync(appConfig.coversPath)) {
      mkdirSync(appConfig.coversPath, { recursive: true });
    }
  }

  static async get(book: Book): Promise<string | null> {
    this.ensureDirectory();
    const files = await promises.readdir(appConfig.coversPath);
    const file = files.find((f) => f.startsWith(book.md5));

    if (file) {
      return `${appConfig.coversPath}/${file}`;
    } else {
      return null;
    }
  }

  static imageExtension(data: Buffer): string | null {
    const match = IMAGE_SIGNATURES.find(({ bytes }) => data.subarray(0, bytes.length).equals(bytes));
    return match?.extension ?? null;
  }

  /** The md5s that have no stored cover, with one read of the directory. */
  static async withoutCover(md5s: string[]): Promise<string[]> {
    this.ensureDirectory();
    const files = await promises.readdir(appConfig.coversPath);
    const stored = new Set(files.map((file) => path.parse(file).name));
    return md5s.filter((md5) => !stored.has(md5));
  }

  /** Stores a cover unless the book already has one: a cover chosen by the user stays. */
  static async saveIfMissing(book: Book, data: Buffer, extension: string): Promise<boolean> {
    if (await this.get(book)) {
      return false;
    }

    await promises.writeFile(path.join(appConfig.coversPath, `${book.md5}${extension}`), data);
    return true;
  }

  static async deleteExisting(book: Book) {
    const files = await promises.readdir(appConfig.coversPath);
    const file = files.find((f) => f.startsWith(book.md5));

    if (file) {
      const filePath = `${appConfig.coversPath}/${file}`;
      rmSync(filePath, { force: true });
    }
  }

  static async upload(book: Book, file: Express.Multer.File) {
    this.ensureDirectory();

    const extension = path.extname(file.originalname) || '';
    const newFilename = `${book.md5}${extension}`;
    const newPath = path.join(path.dirname(file.path), newFilename);
    // Only now: a rejected or broken upload must leave the old cover in place.
    await this.deleteExisting(book);
    await promises.rename(file.path, newPath);
  }
}

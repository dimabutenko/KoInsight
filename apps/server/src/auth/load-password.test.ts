import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { loadPassword } from './load-password';

describe('loadPassword', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'koinsight-options-'));
  afterAll(() => rmSync(folder, { recursive: true }));

  const optionsFile = (content: string) => {
    const file = path.join(folder, 'options.json');
    writeFileSync(file, content);
    return file;
  };

  it('prefers the environment variable', () => {
    const OPTIONS_PATH = optionsFile('{"password":"from-file"}');
    expect(loadPassword({ KOINSIGHT_PASSWORD: 'from-env', OPTIONS_PATH })).toBe('from-env');
  });

  it('reads the options file', () => {
    const OPTIONS_PATH = optionsFile('{"password":"from-file"}');
    expect(loadPassword({ OPTIONS_PATH })).toBe('from-file');
  });

  it('is empty without a file or without the option', () => {
    expect(loadPassword({ OPTIONS_PATH: path.join(folder, 'absent.json') })).toBe('');
    expect(loadPassword({ OPTIONS_PATH: optionsFile('{}') })).toBe('');
  });

  it('throws on an invalid file without quoting it', () => {
    const OPTIONS_PATH = optionsFile('{"password":"hunter2",');
    expect(() => loadPassword({ OPTIONS_PATH })).toThrow(/^Cannot read the options file/);
    expect(() => loadPassword({ OPTIONS_PATH })).not.toThrow(/hunter2/);
  });

  it('throws when the password is not a string', () => {
    const OPTIONS_PATH = optionsFile('{"password":1234}');
    expect(() => loadPassword({ OPTIONS_PATH })).toThrow(/must be a string/);
  });
});

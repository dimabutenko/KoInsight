import { existsSync, readFileSync } from 'fs';

/**
 * Password of the KOReader endpoints: KOINSIGHT_PASSWORD, otherwise `password` from the
 * Home Assistant add-on options file. An unreadable or invalid options file throws, so
 * that the server never starts open by mistake.
 */
export function loadPassword(env: NodeJS.ProcessEnv = process.env): string {
  if (env.KOINSIGHT_PASSWORD) {
    return env.KOINSIGHT_PASSWORD;
  }

  const optionsPath = env.OPTIONS_PATH || '/data/options.json';
  if (!existsSync(optionsPath)) {
    return '';
  }

  let password: unknown;
  try {
    password = JSON.parse(readFileSync(optionsPath, 'utf8'))?.password;
  } catch {
    // The parser message can quote the file, which holds the password.
    throw new Error(`Cannot read the options file ${optionsPath}`);
  }

  if (password === undefined || password === null) {
    return '';
  }
  if (typeof password !== 'string') {
    throw new Error(`"password" in ${optionsPath} must be a string`);
  }
  return password;
}

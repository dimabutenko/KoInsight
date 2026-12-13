/** `INGRESS_PORT`: unset or empty means a single listener. */
export function parseIngressPort(value: string | undefined, publicPort: number): number | null {
  if (!value) {
    return null;
  }
  const port = Number(value);
  // Never fall back to the single listener: it would publish the web UI.
  if (!Number.isInteger(port) || port < 1 || port > 65535 || port === publicPort) {
    throw new Error(`INGRESS_PORT must be a port other than ${publicPort}, got "${value}"`);
  }
  return port;
}

// Path the app is served under, from <base href>: '' at the root, a prefix behind ingress.
export const BASE_PATH = new URL(document.baseURI).pathname.replace(/\/$/, '');

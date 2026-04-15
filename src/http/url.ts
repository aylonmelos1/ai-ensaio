import { env } from '../env';

export function absoluteUrl(pathname: string) {
  const base = env().BASE_URL.replace(/\/+$/, '');
  const p = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${base}${p}`;
}


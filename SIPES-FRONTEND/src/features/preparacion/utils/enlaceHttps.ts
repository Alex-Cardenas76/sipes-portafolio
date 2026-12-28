export function enlaceHttps(valor: string | null | undefined): string | null {
  if (!valor || !/^https:\/\//i.test(valor) || /\s/.test(valor)) return null;
  try {
    const url = new URL(valor);
    return url.username || url.password ? null : url.href;
  } catch {
    return null;
  }
}

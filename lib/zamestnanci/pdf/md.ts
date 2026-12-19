// lib/zamestnanci/pdf/md.ts — markdown z nastavení → prostý text pro react-pdf.

/** Markdown → odstavce prostého textu (PDF nemá HTML). Tučné/odkazy se zploští. */
export function mdNaOdstavce(md: string | null): string[] {
  if (!md) return []
  return md
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((blok) =>
      blok
        .split('\n')
        .map((r) => r.replace(/^#{1,6}\s+/, '').replace(/^\s*[-*+]\s+/, '• '))
        .join('\n')
        .replace(/\*\*(.+?)\*\*|__(.+?)__/g, '$1$2')
        .replace(/(^|\W)[*_](\S.*?\S|\S)[*_](?=\W|$)/g, '$1$2')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
        .trim(),
    )
    .filter(Boolean)
}

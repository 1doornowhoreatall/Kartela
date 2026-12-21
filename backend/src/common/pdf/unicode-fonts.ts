import { existsSync } from 'fs';
import path from 'path';
import type PDFDocument from 'pdfkit';

type UnicodePdfDocument = InstanceType<typeof PDFDocument>;

export const PDF_FONTS = {
  regular: 'DejaVuSans',
  bold: 'DejaVuSans-Bold',
} as const;

const FONT_FILES = {
  regular: 'DejaVuSans.ttf',
  bold: 'DejaVuSans-Bold.ttf',
} as const;

function resolveFontDirectory(): string {
  // Source, compiled, and Docker layouts all keep common/pdf two levels below
  // the application root. The other candidates support custom working dirs.
  const candidates = [
    path.resolve(__dirname, '../../../assets/fonts'),
    path.resolve(process.cwd(), 'assets/fonts'),
    path.resolve('/usr/src/app/assets/fonts'),
  ];

  const directory = candidates.find((candidate) =>
    Object.values(FONT_FILES).every((file) => existsSync(path.join(candidate, file))),
  );

  if (!directory) {
    throw new Error(
      `Unicode PDF fonts not found. Expected ${Object.values(FONT_FILES).join(' and ')} in ` +
        `${candidates.join(', ')}`,
    );
  }

  return directory;
}

/** Register embedded Unicode fonts before any text is drawn. */
export function registerUnicodeFonts(doc: UnicodePdfDocument): void {
  const directory = resolveFontDirectory();
  doc.registerFont(PDF_FONTS.regular, path.join(directory, FONT_FILES.regular));
  doc.registerFont(PDF_FONTS.bold, path.join(directory, FONT_FILES.bold));
  doc.font(PDF_FONTS.regular);
}

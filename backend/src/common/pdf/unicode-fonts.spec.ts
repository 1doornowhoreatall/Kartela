import PDFDocument from 'pdfkit';
import { inflateSync } from 'zlib';
import { PdfFormatHelperService } from '../../modules/pdf-branding/pdf-format-helper.service.js';
import { PDF_FONTS, registerUnicodeFonts } from './unicode-fonts.js';

type UnicodeMap = Map<number, string>;

function utf16Be(hex: string): string {
  let value = '';
  for (let index = 0; index < hex.length; index += 4) {
    value += String.fromCharCode(Number.parseInt(hex.slice(index, index + 4), 16));
  }
  return value;
}

function parseToUnicodeMap(cmap: string): UnicodeMap {
  const map: UnicodeMap = new Map();

  for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const entry of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) {
      map.set(Number.parseInt(entry[1], 16), utf16Be(entry[2]));
    }
  }

  for (const block of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const entry of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*\[([\s\S]*?)\]/gi)) {
      const start = Number.parseInt(entry[1], 16);
      const destinations = [...entry[3].matchAll(/<([0-9a-f]+)>/gi)];
      destinations.forEach((destination, index) => {
        map.set(start + index, utf16Be(destination[1]));
      });
    }

    for (const line of block[1].split(/\r?\n/)) {
      if (line.includes('[')) continue;
      for (const entry of line.matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) {
        const start = Number.parseInt(entry[1], 16);
        const end = Number.parseInt(entry[2], 16);
        const destination = Number.parseInt(entry[3], 16);
        for (let code = start; code <= end; code += 1) {
          map.set(code, String.fromCharCode(destination + code - start));
        }
      }
    }
  }

  return map;
}

/** Minimal PDFKit text extractor using its Identity-H and ToUnicode streams. */
function extractPdfText(pdf: Buffer): string {
  const source = pdf.toString('latin1');
  const objects = new Map<number, string>();
  const streams = new Map<number, string>();

  for (const match of source.matchAll(/(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g)) {
    objects.set(Number(match[1]), match[2]);
  }

  for (const match of source.matchAll(/(\d+)\s+0\s+obj\s*<<((?:(?!endobj)[\s\S])*?)>>\s*stream\r?\n([\s\S]*?)endstream/g)) {
    const dictionary = match[2];
    let stream = match[3].replace(/\r?\n$/, '');
    if (/\/FlateDecode/.test(dictionary)) {
      stream = inflateSync(Buffer.from(stream, 'latin1')).toString('latin1');
    }
    streams.set(Number(match[1]), stream);
  }

  const fontMaps = new Map<string, UnicodeMap>();
  for (const match of source.matchAll(/\/(F\d+)\s+(\d+)\s+0\s+R/g)) {
    const fontObject = objects.get(Number(match[2])) || '';
    const toUnicodeRef = fontObject.match(/\/ToUnicode\s+(\d+)\s+0\s+R/);
    if (!toUnicodeRef) continue;
    const cmap = streams.get(Number(toUnicodeRef[1]));
    if (cmap) fontMaps.set(match[1], parseToUnicodeMap(cmap));
  }

  let text = '';
  for (const stream of streams.values()) {
    if (!stream.includes('BT')) continue;
    let currentFont: UnicodeMap | undefined;
    for (const token of stream.matchAll(/\/(F\d+)\s+[\d.]+\s+Tf|<([0-9a-f]+)>/gi)) {
      if (token[1]) {
        currentFont = fontMaps.get(token[1]);
      } else if (token[2] && currentFont) {
        for (let index = 0; index < token[2].length; index += 4) {
          text += currentFont.get(Number.parseInt(token[2].slice(index, index + 4), 16)) || '\ufffd';
        }
      }
    }
    text += '\n';
  }

  return text;
}

async function renderUnicodePdf(): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
    registerUnicodeFonts(doc);
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font(PDF_FONTS.regular).fontSize(12).text('Nëntotali — Bërnaba Çela');
    doc.font(PDF_FONTS.bold).text('Vlerësimi — Dëshmorët');

    const formatter = new PdfFormatHelperService();
    const pageRange = { start: 0, count: 1 };
    formatter.applyWatermarks(doc, pageRange, 'Klinikë — Çelësi');
    formatter.applyPageNumbers(doc, pageRange);
    doc.end();
  });
}

describe('Unicode PDF fonts', () => {
  it('embeds DejaVu regular/bold and extracts Albanian text and em dashes', async () => {
    const pdf = await renderUnicodePdf();
    const text = extractPdfText(pdf);

    expect(pdf.toString('latin1')).toContain('+DejaVuSans');
    expect(pdf.toString('latin1')).toContain('+DejaVuSans-Bold');
    expect(text).toContain('Nëntotali — Bërnaba Çela');
    expect(text).toContain('Vlerësimi — Dëshmorët');
    expect(text).toContain('Faqja 1 nga 1');
    expect(text).not.toContain('\ufffd');
  });
});

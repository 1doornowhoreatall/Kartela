import { Injectable } from '@nestjs/common';
import { PDF_COLORS, PdfDocumentMeta } from './branding-helper.service.js';
import { PDF_FONTS } from '../../common/pdf/unicode-fonts.js';

/**
 * Shared helpers for professional EMR-grade PDF output across all A4 services.
 *
 * - Page numbers ("Faqja X nga Y") via bufferPages + page range event
 * - Diagonal watermark ("KARTELA.AL" or clinic name) behind content
 * - PDF document metadata via doc.info
 * - Consistent table border rendering
 */
@Injectable()
export class PdfFormatHelperService {
  /**
   * Set PDF document metadata (title, author, subject, keywords).
   * Call once right after creating the PDFDocument.
   */
  setMetadata(
    doc: PDFKit.PDFDocument,
    meta: PdfDocumentMeta,
  ): void {
    try {
      doc.info = {
        ...doc.info,
        Title: meta.title,
        Author: meta.author,
        Subject: meta.subject,
        Keywords: meta.keywords ?? '',
        Creator: 'Kartela.al EMR',
        Producer: 'Kartela.al EMR (PDFKit)',
      };
    } catch {
      // Setting metadata is best-effort; never block PDF generation
    }
  }

  /**
   * Draw a light-gray diagonal watermark behind content on every buffered page.
   * Uses "KARTELA.AL" or the clinic name as the watermark text.
   *
   * IMPORTANT: call this AFTER doc.end() has been queued and buffered pages
   * are available, OR call inside the document's data flow before `doc.end()`.
   * The recommended pattern is to use `doc.on('end')` AFTER flushing via
   * `doc.flushPages()`. Since we use bufferPages, we apply the watermark
   * in `applyPageRangeEnhancements` which iterates over all pages.
   */
  drawWatermarkOnPage(
    doc: PDFKit.PDFDocument,
    page: PDFKit.PDFPage,
    text: string,
  ): void {
    const pageWidth = Array.isArray(page.size) ? page.size[0] : 595;
    const pageHeight = Array.isArray(page.size) ? page.size[1] : 842;

    const originalFill = (page as any).fillColor;
    const context = page as unknown as {
      fillColor: (color: string) => void;
      font: (font: string) => void;
      fontSize: (size: number) => void;
      text: (str: string, x: number, y: number, opts?: any) => void;
      save: () => void;
      restore: () => void;
      rotate: (angle: number, opts?: any) => void;
      opacity: (value: number) => void;
      fillOpacity: (value: number) => void;
    };

    const rotateAngle = Math.atan(pageHeight / pageWidth);
    const centerX = pageWidth / 2;
    const centerY = pageHeight / 2;

    try {
      context.save();
      context.fillColor(PDF_COLORS.watermark);
      context.fillOpacity(0.12);
      context.font(PDF_FONTS.bold);
      context.fontSize(90);
      context.rotate(rotateAngle, { origin: [centerX, centerY] });
      context.text(text, centerX, centerY, {
        width: 600,
        align: 'center',
        baseline: 'middle',
        lineBreak: false,
      } as any);
      context.restore();
    } catch {
      // best-effort; never block PDF generation
    }
  }

  /**
   * Draw page numbers ("Faqja X nga Y") in the footer of every buffered page.
   * Must be called AFTER all content has been written but BEFORE `doc.end()`
   * is invoked, using `doc.flushPages()` to make buffered pages accessible.
   *
   * Usage pattern:
   *   // ... draw all content ...
   *   doc.flushPages();
   *   const range = doc.bufferedPageRange();
   *   pdfFormatHelper.applyPageNumbers(doc, range);
   *   doc.end();
   */
  applyPageNumbers(
    doc: PDFKit.PDFDocument,
    range: PDFKit.PDFDocument['bufferedPageRange'] extends () => infer R ? R : any,
  ): void {
    const total = range.count || (range.start + range.count) || 1;
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      try {
        const pageWidth = doc.page.width;
        const pageNum = i - range.start + 1;
        doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textFaint);
        doc.text(
          `Faqja ${pageNum} nga ${range.count}`,
          48,
          doc.page.height - 22,
          { width: pageWidth - 96, align: 'center' },
        );
      } catch {
        // best-effort
      }
    }
  }

  /**
   * Apply watermarks to all buffered pages.
   * Must be called AFTER `doc.flushPages()` but BEFORE `doc.end()`.
   */
  applyWatermarks(
    doc: PDFKit.PDFDocument,
    range: PDFKit.PDFDocument['bufferedPageRange'] extends () => infer R ? R : any,
    watermarkText: string,
  ): void {
    for (let i = range.start; i < range.start + range.count; i++) {
      try {
        doc.switchToPage(i);
        const page = doc.page;
        this.drawWatermarkOnPage(doc, page, watermarkText);
      } catch {
        // best-effort
      }
    }
  }

  /**
   * Convenience method that flushes pages and applies both page numbers
   * and watermarks to all buffered pages. Call this right before `doc.end()`.
   */
  finalizeBufferedPages(
    doc: PDFKit.PDFDocument,
    watermarkText: string,
  ): void {
    try {
      doc.flushPages();
    } catch {
      // flushPages may fail if no buffered pages; ignore
    }
    let range: any;
    try {
      range = doc.bufferedPageRange();
    } catch {
      range = { start: 0, count: 1 };
    }
    this.applyWatermarks(doc, range, watermarkText);
    this.applyPageNumbers(doc, range);
  }

  /**
   * Draw a bordered table cell with consistent styling.
   * Draws a rectangle with visible border lines (not just background fills).
   */
  drawTableCell(
    doc: PDFKit.PDFDocument,
    x: number,
    y: number,
    width: number,
    height: number,
    options: { fill?: string; stroke?: string; strokeWidth?: number } = {},
  ): void {
    const { fill, stroke = PDF_COLORS.tableBorder, strokeWidth = 0.5 } = options;
    if (fill) {
      doc.rect(x, y, width, height).fill(fill);
    }
    if (stroke) {
      doc.rect(x, y, width, height).lineWidth(strokeWidth).stroke(stroke);
    }
  }

  /**
   * Draw a full table grid with borders around all cells.
   * This improves on background-fill-only tables by adding visible border lines.
   */
  drawTableGrid(
    doc: PDFKit.PDFDocument,
    x: number,
    y: number,
    totalWidth: number,
    rowHeights: number[],
    columnCount: number,
  ): void {
    doc.lineWidth(0.5).strokeColor(PDF_COLORS.tableBorder);
    // Outer border
    const totalHeight = rowHeights.reduce((sum, h) => sum + h, 0);
    doc.rect(x, y, totalWidth, totalHeight).stroke(PDF_COLORS.tableBorder);

    // Horizontal lines between rows
    let currentY = y;
    for (const h of rowHeights) {
      currentY += h;
      doc.moveTo(x, currentY).lineTo(x + totalWidth, currentY).stroke(PDF_COLORS.tableBorder);
    }

    // Vertical lines between columns
    const colWidth = totalWidth / columnCount;
    for (let c = 1; c < columnCount; c++) {
      const colX = x + colWidth * c;
      doc.moveTo(colX, y).lineTo(colX, y + totalHeight).stroke(PDF_COLORS.tableBorder);
    }
  }
}

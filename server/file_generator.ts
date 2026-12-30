import crypto from "crypto";
import PDFDocument from "pdfkit";
import {
  AlignmentType,
  Document as DocxDocument,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import ExcelJS from "exceljs";
import PptxGenJS from "pptxgenjs";
import JSZip from "jszip";
import { createInteractionSafe } from "./gemini_client.ts";
import { execute, flushDatabase, queryOne } from "./database.ts";

export type SupportedFileFormat = "pdf" | "docx" | "xlsx" | "pptx" | "csv" | "txt" | "zip" | "code";

export interface GeneratedFileMeta {
  id: string;
  filename: string;
  mimeType: string;
  format: SupportedFileFormat;
  sizeBytes: number;
  title: string;
  summary: string;
  downloadUrl: string;
}

interface StoredFileRow {
  id: string;
  user_id: string;
  filename: string;
  mime_type: string;
  format: string;
  size_bytes: number;
  content_base64: string;
  created_at: number;
}

interface DocSection {
  heading: string;
  body: string;
  bullets?: string[];
  code?: string;
}

interface StructuredDocSpec {
  title: string;
  subtitle?: string;
  summary: string;
  filenameSlug: string;
  sections: DocSection[];
}

interface TableSheetSpec {
  title: string;
  summary: string;
  filenameSlug: string;
  sheetName?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

interface SlideSpec {
  title: string;
  bullets: string[];
  note?: string;
}

interface PresentationSpec {
  title: string;
  subtitle?: string;
  summary: string;
  filenameSlug: string;
  slides: SlideSpec[];
}

interface ZipProjectSpec {
  title: string;
  summary: string;
  filenameSlug: string;
  files: Array<{ path: string; content: string }>;
}

const MIME_BY_FORMAT: Record<SupportedFileFormat, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  csv: "text/csv; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  zip: "application/zip",
  code: "text/plain; charset=utf-8",
};

export function sanitizeDownloadFilename(raw: string, fallbackExt: string): string {
  const base = raw
    .trim()
    .replace(/[/\\?%*:|"<>]/g, "-")
    .replace(/\.{2,}/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 80);
  const safeBase = base || "orbis-document";
  const extMatch = safeBase.match(/\.([a-z0-9]{1,8})$/i);
  return extMatch ? safeBase : `${safeBase}.${fallbackExt}`;
}

export function sanitizeZipEntryPath(raw: string): string {
  const normalized = raw
    .replace(/\\/g, "/")
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .map((seg) => seg.replace(/[<>:"|?*]/g, "_"))
    .join("/");
  return normalized.slice(0, 120) || "file.txt";
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function saveGeneratedFile(params: {
  userId: string;
  conversationId?: string | null;
  messageId?: string | null;
  filename: string;
  format: SupportedFileFormat;
  mimeType?: string;
  buffer: Buffer;
  title: string;
  summary: string;
}): Promise<GeneratedFileMeta> {
  const id = `fil_${crypto.randomUUID()}`;
  const mimeType = params.mimeType ?? MIME_BY_FORMAT[params.format];
  const safeName = sanitizeDownloadFilename(params.filename, params.format === "code" ? "txt" : params.format);

  await execute(
    `INSERT INTO generated_files (id, user_id, conversation_id, message_id, filename, mime_type, format, size_bytes, content_base64, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.userId,
      params.conversationId ?? null,
      params.messageId ?? null,
      safeName,
      mimeType,
      params.format,
      params.buffer.length,
      params.buffer.toString("base64"),
      Date.now(),
    ]
  );
  flushDatabase();

  return {
    id,
    filename: safeName,
    mimeType,
    format: params.format,
    sizeBytes: params.buffer.length,
    title: params.title,
    summary: params.summary,
    downloadUrl: `/api/files/${id}/download`,
  };
}

export async function getGeneratedFileForUser(
  userId: string,
  fileId: string
): Promise<{ filename: string; mimeType: string; buffer: Buffer } | null> {
  const row = await queryOne<StoredFileRow>(
    "SELECT * FROM generated_files WHERE id = ? AND user_id = ?",
    [fileId, userId]
  );
  if (!row) return null;
  return {
    filename: row.filename,
    mimeType: row.mime_type,
    buffer: Buffer.from(row.content_base64, "base64"),
  };
}

async function buildPdfBuffer(spec: StructuredDocSpec): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 54,
      info: {
        Title: spec.title,
        Author: "Orbis AI",
      },
      bufferPages: true,
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header band
    doc.save();
    doc.rect(0, 0, doc.page.width, 8).fill("#2563eb");
    doc.restore();

    doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(22).text(spec.title, { align: "left" });
    if (spec.subtitle) {
      doc.moveDown(0.3).fillColor("#475569").font("Helvetica").fontSize(12).text(spec.subtitle);
    }
    doc
      .moveDown(0.4)
      .fillColor("#64748b")
      .font("Helvetica")
      .fontSize(9)
      .text(`Generated by Orbis AI · ${new Date().toISOString().slice(0, 10)}`);

    doc.moveDown(0.8);
    doc
      .strokeColor("#cbd5e1")
      .lineWidth(1)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .stroke();
    doc.moveDown(0.9);

    for (const sec of spec.sections) {
      if (doc.y > doc.page.height - 140) doc.addPage();
      doc.fillColor("#1e3a8a").font("Helvetica-Bold").fontSize(13.5).text(sec.heading);
      doc.moveDown(0.3);
      if (sec.body) {
        doc.fillColor("#1e293b").font("Helvetica").fontSize(10.5).text(sec.body, {
          lineGap: 3,
          align: "left",
        });
        doc.moveDown(0.35);
      }
      if (Array.isArray(sec.bullets) && sec.bullets.length > 0) {
        for (const bullet of sec.bullets) {
          doc.fillColor("#1e293b").font("Helvetica").fontSize(10.5).text(`•  ${bullet}`, {
            indent: 14,
            lineGap: 2,
          });
        }
        doc.moveDown(0.35);
      }
      if (sec.code) {
        doc.moveDown(0.15);
        const startY = doc.y;
        const textOpts = { width: doc.page.width - doc.page.margins.left - doc.page.margins.right - 20 };
        const codeH = Math.min(260, doc.heightOfString(sec.code, textOpts) + 16);
        doc.save();
        doc.roundedRect(doc.page.margins.left, startY, doc.page.width - doc.page.margins.left - doc.page.margins.right, codeH, 4).fill("#f1f5f9");
        doc.restore();
        doc.fillColor("#0f172a").font("Courier").fontSize(8.5).text(sec.code, doc.page.margins.left + 10, startY + 8, textOpts);
        doc.y = startY + codeH + 8;
      }
      doc.moveDown(0.6);
    }

    // Footer page numbers
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      doc
        .fillColor("#94a3b8")
        .font("Helvetica")
        .fontSize(8.5)
        .text(`Page ${i + 1} of ${pages.count}`, 54, doc.page.height - 34, {
          width: doc.page.width - 108,
          align: "center",
        });
    }

    doc.end();
  });
}

async function buildDocxBuffer(spec: StructuredDocSpec): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      text: spec.title,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.LEFT,
      spacing: { after: 140 },
    }),
  ];

  if (spec.subtitle) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: spec.subtitle, italics: true, color: "475569", size: 22 })],
        spacing: { after: 180 },
      })
    );
  }

  for (const sec of spec.sections) {
    children.push(
      new Paragraph({
        text: sec.heading,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 220, after: 100 },
      })
    );
    if (sec.body) {
      for (const line of sec.body.split(/\n+/)) {
        if (!line.trim()) continue;
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line.trim(), size: 22 })],
            spacing: { after: 100 },
          })
        );
      }
    }
    if (Array.isArray(sec.bullets)) {
      for (const b of sec.bullets) {
        children.push(
          new Paragraph({
            text: b,
            bullet: { level: 0 },
            spacing: { after: 60 },
          })
        );
      }
    }
    if (sec.code) {
      for (const line of sec.code.split("\n")) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line || " ", font: "Courier New", size: 18, color: "0f172a" })],
            spacing: { after: 20 },
          })
        );
      }
    }
  }

  const doc = new DocxDocument({
    creator: "Orbis AI",
    title: spec.title,
    sections: [{ children }],
  });

  const buf = await Packer.toBuffer(doc);
  return Buffer.from(buf);
}

async function buildXlsxBuffer(spec: TableSheetSpec): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Orbis AI";
  wb.created = new Date();
  const sheetTitle =
    (spec.sheetName || spec.title || "Sheet1").replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Sheet1";
  const ws = wb.addWorksheet(sheetTitle);

  const headerRow = ws.addRow(spec.columns);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E3A8A" },
  };
  for (const r of spec.rows) {
    ws.addRow(r);
  }
  spec.columns.forEach((col, idx) => {
    const maxLen = Math.max(
      col.length,
      ...spec.rows.slice(0, 50).map((r) => String(r[idx] ?? "").length)
    );
    ws.getColumn(idx + 1).width = Math.min(48, Math.max(12, maxLen + 3));
  });

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

async function buildPptxBuffer(spec: PresentationSpec): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "Orbis AI";
  pptx.title = spec.title;

  // Title Slide (Orbis dark navy palette)
  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: "0B1120" };
  titleSlide.addShape("rect", {
    x: 0,
    y: 0,
    w: "100%",
    h: 0.14,
    fill: { color: "2563EB" },
  });
  titleSlide.addText(spec.title, {
    x: 0.8,
    y: 1.9,
    w: 8.4,
    h: 1.3,
    fontSize: 34,
    bold: true,
    color: "FFFFFF",
  });
  titleSlide.addText(spec.subtitle || "Created with Orbis AI", {
    x: 0.8,
    y: 3.3,
    w: 8.4,
    h: 0.6,
    fontSize: 16,
    color: "93C5FD",
  });

  // Content slides
  for (const s of spec.slides.slice(0, 12)) {
    const slide = pptx.addSlide();
    slide.background = { color: "F8FAFC" };
    slide.addShape("rect", {
      x: 0,
      y: 0,
      w: "100%",
      h: 0.12,
      fill: { color: "2563EB" },
    });
    slide.addText(s.title, {
      x: 0.65,
      y: 0.45,
      w: 8.7,
      h: 0.7,
      fontSize: 24,
      bold: true,
      color: "0F172A",
    });
    const bulletItems = s.bullets.slice(0, 7).map((b) => ({
      text: b,
      options: { bullet: true, breakLine: true, fontSize: 16, color: "334155" },
    }));
    slide.addText(bulletItems, {
      x: 0.75,
      y: 1.35,
      w: 8.5,
      h: 3.6,
      lineSpacingMultiple: 1.35,
    });
    if (s.note) {
      slide.addNotes(s.note);
    }
  }

  const out = await pptx.write({ outputType: "nodebuffer" });
  return Buffer.from(out as Buffer);
}

export async function buildZipFromFiles(files: Array<{ path: string; content: string }>): Promise<Buffer> {
  const zip = new JSZip();
  const seen = new Set<string>();
  for (const f of files.slice(0, 40)) {
    const cleanPath = sanitizeZipEntryPath(f.path);
    if (seen.has(cleanPath)) continue;
    seen.add(cleanPath);
    zip.file(cleanPath, f.content ?? "");
  }
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return Buffer.from(buf);
}

export async function generateCollegeProjectZip(params: {
  userId: string;
  conversationId?: string | null;
  title: string;
  readmeMarkdown: string;
  codeFiles: Array<{ path: string; content: string }>;
}): Promise<GeneratedFileMeta> {
  const slug = sanitizeDownloadFilename(params.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), "zip");
  const allFiles = [
    { path: "README.md", content: params.readmeMarkdown },
    ...params.codeFiles,
  ];
  const buffer = await buildZipFromFiles(allFiles);
  return saveGeneratedFile({
    userId: params.userId,
    conversationId: params.conversationId,
    filename: slug,
    format: "zip",
    buffer,
    title: params.title,
    summary: `ZIP project package with ${allFiles.length} files including README.md.`,
  });
}

export async function generateDownloadableFile(params: {
  userId: string;
  conversationId?: string | null;
  prompt: string;
  format: SupportedFileFormat;
  contextHistory?: string;
}): Promise<GeneratedFileMeta> {
  const { format, prompt, contextHistory } = params;
  const ctxBlock = contextHistory ? `\n\nRecent conversation context (use if relevant):\n${contextHistory.slice(0, 2200)}` : "";

  if (format === "pdf" || format === "docx") {
    const res = await createInteractionSafe({
      model: "gemini-3.5-flash-lite",
      input: `Create a professional, richly structured document matching the user's request (English/Hindi/Hinglish as requested).
Return STRICT JSON ONLY:
{"title":"Document Title","subtitle":"Concise subtitle","filenameSlug":"short-slug","summary":"1-2 sentence summary","sections":[{"heading":"Section Title","body":"Detailed paragraph(s)","bullets":["Point 1","Point 2"],"code":"optional code snippet"}]}
Include 4 to 7 thorough, genuinely useful sections (no filler placeholders).
Request: ${prompt}${ctxBlock}`,
      generation_config: { thinking_level: "low" },
      store: false,
    });
    const parsed = extractJsonObject(res.output_text ?? "");
    const rawSections = Array.isArray(parsed?.sections) ? parsed.sections : [];
    const spec: StructuredDocSpec = {
      title: typeof parsed?.title === "string" && parsed.title.trim() ? parsed.title.trim().slice(0, 90) : "Orbis Document",
      subtitle: typeof parsed?.subtitle === "string" ? parsed.subtitle.trim().slice(0, 140) : undefined,
      summary: typeof parsed?.summary === "string" && parsed.summary.trim() ? parsed.summary.trim().slice(0, 260) : `Generated ${format.toUpperCase()} document.`,
      filenameSlug: typeof parsed?.filenameSlug === "string" ? parsed.filenameSlug.trim() : "orbis-document",
      sections:
        rawSections.length > 0
          ? rawSections.slice(0, 12).map((s, idx) => {
              const obj = (s ?? {}) as Record<string, unknown>;
              return {
                heading: typeof obj.heading === "string" ? obj.heading.slice(0, 90) : `Section ${idx + 1}`,
                body: typeof obj.body === "string" ? obj.body : "",
                bullets: Array.isArray(obj.bullets) ? obj.bullets.map((b) => String(b)).slice(0, 12) : undefined,
                code: typeof obj.code === "string" && obj.code.trim() ? obj.code : undefined,
              };
            })
          : [{ heading: "Overview", body: (res.output_text ?? prompt).slice(0, 4000) }],
    };

    const buffer = format === "pdf" ? await buildPdfBuffer(spec) : await buildDocxBuffer(spec);
    return saveGeneratedFile({
      userId: params.userId,
      conversationId: params.conversationId,
      filename: `${spec.filenameSlug}.${format}`,
      format,
      buffer,
      title: spec.title,
      summary: spec.summary,
    });
  }

  if (format === "xlsx" || format === "csv") {
    const res = await createInteractionSafe({
      model: "gemini-3.5-flash-lite",
      input: `Create a clean, realistic spreadsheet table matching the user's request.
Return STRICT JSON ONLY:
{"title":"Sheet Title","sheetName":"Data","filenameSlug":"short-slug","summary":"1-2 sentence summary","columns":["Col1","Col2"],"rows":[["val1",123]]}
Include 8 to 20 useful realistic rows (use real numbers, not strings, for numeric columns).
Request: ${prompt}${ctxBlock}`,
      generation_config: { thinking_level: "low" },
      store: false,
    });
    const parsed = extractJsonObject(res.output_text ?? "");
    const columns = Array.isArray(parsed?.columns)
      ? parsed.columns.map((c) => String(c).slice(0, 40)).slice(0, 14)
      : ["Item", "Category", "Value", "Notes"];
    const rows = Array.isArray(parsed?.rows)
      ? parsed.rows.slice(0, 100).map((r) =>
          Array.isArray(r) ? r.slice(0, columns.length).map((cell) => (typeof cell === "number" ? cell : String(cell ?? ""))) : []
        )
      : [["Sample", "General", 100, "Generated by Orbis AI"]];

    const spec: TableSheetSpec = {
      title: typeof parsed?.title === "string" ? parsed.title.slice(0, 80) : "Orbis Spreadsheet",
      sheetName: typeof parsed?.sheetName === "string" ? parsed.sheetName.slice(0, 31) : "Sheet1",
      filenameSlug: typeof parsed?.filenameSlug === "string" ? parsed.filenameSlug.trim() : "orbis-sheet",
      summary: typeof parsed?.summary === "string" ? parsed.summary.slice(0, 240) : `Spreadsheet with ${rows.length} rows.`,
      columns,
      rows,
    };

    const buffer =
      format === "xlsx"
        ? await buildXlsxBuffer(spec)
        : Buffer.from(
            [spec.columns.map(escapeCsvCell).join(","), ...spec.rows.map((r) => r.map(escapeCsvCell).join(","))].join("\n"),
            "utf-8"
          );

    return saveGeneratedFile({
      userId: params.userId,
      conversationId: params.conversationId,
      filename: `${spec.filenameSlug}.${format}`,
      format,
      buffer,
      title: spec.title,
      summary: spec.summary,
    });
  }

  if (format === "pptx") {
    const res = await createInteractionSafe({
      model: "gemini-3.5-flash-lite",
      input: `Create a polished PowerPoint presentation deck matching the user's request (English/Hindi/Hinglish as requested).
Return STRICT JSON ONLY:
{"title":"Deck Title","subtitle":"Presenter or tagline","filenameSlug":"short-slug","summary":"1-2 sentence summary","slides":[{"title":"Slide Title","bullets":["Crisp point 1","Crisp point 2"],"note":"Speaker note"}]}
Include 6 to 10 clear, well-paced slides.
Request: ${prompt}${ctxBlock}`,
      generation_config: { thinking_level: "low" },
      store: false,
    });
    const parsed = extractJsonObject(res.output_text ?? "");
    const rawSlides = Array.isArray(parsed?.slides) ? parsed.slides : [];
    const spec: PresentationSpec = {
      title: typeof parsed?.title === "string" ? parsed.title.slice(0, 85) : "Orbis Presentation",
      subtitle: typeof parsed?.subtitle === "string" ? parsed.subtitle.slice(0, 120) : "Prepared by Orbis AI",
      filenameSlug: typeof parsed?.filenameSlug === "string" ? parsed.filenameSlug.trim() : "orbis-deck",
      summary: typeof parsed?.summary === "string" ? parsed.summary.slice(0, 240) : `Presentation deck with ${Math.max(1, rawSlides.length)} slides.`,
      slides:
        rawSlides.length > 0
          ? rawSlides.slice(0, 12).map((s, idx) => {
              const obj = (s ?? {}) as Record<string, unknown>;
              return {
                title: typeof obj.title === "string" ? obj.title.slice(0, 80) : `Slide ${idx + 1}`,
                bullets: Array.isArray(obj.bullets) ? obj.bullets.map((b) => String(b)).slice(0, 7) : ["Key takeaway"],
                note: typeof obj.note === "string" ? obj.note.slice(0, 300) : undefined,
              };
            })
          : [{ title: "Overview", bullets: [prompt.slice(0, 140)] }],
    };

    const buffer = await buildPptxBuffer(spec);
    return saveGeneratedFile({
      userId: params.userId,
      conversationId: params.conversationId,
      filename: `${spec.filenameSlug}.pptx`,
      format: "pptx",
      buffer,
      title: spec.title,
      summary: spec.summary,
    });
  }

  if (format === "zip") {
    const res = await createInteractionSafe({
      model: "gemini-helium",
      input: `Create a complete, runnable, multi-file starter project matching the user's request.
Return STRICT JSON ONLY:
{"title":"Project Name","filenameSlug":"project-slug","summary":"1-2 sentence summary","files":[{"path":"README.md","content":"..."},{"path":"index.html","content":"..."}]}
Include 3 to 8 clean, complete, working files with zero TODO placeholders.
Request: ${prompt}${ctxBlock}`,
      generation_config: { thinking_level: "low" },
      store: false,
    });
    const parsed = extractJsonObject(res.output_text ?? "");
    const rawFiles = Array.isArray(parsed?.files) ? parsed.files : [];
    const files =
      rawFiles.length > 0
        ? rawFiles
            .slice(0, 20)
            .map((f) => {
              const obj = (f ?? {}) as Record<string, unknown>;
              return {
                path: typeof obj.path === "string" ? obj.path : "file.txt",
                content: typeof obj.content === "string" ? obj.content : "",
              };
            })
            .filter((f) => f.content.length > 0)
        : [{ path: "README.md", content: `# Orbis Project\n\n${res.output_text ?? prompt}` }];

    const spec: ZipProjectSpec = {
      title: typeof parsed?.title === "string" ? parsed.title.slice(0, 80) : "Orbis Project",
      filenameSlug: typeof parsed?.filenameSlug === "string" ? parsed.filenameSlug.trim() : "orbis-project",
      summary: typeof parsed?.summary === "string" ? parsed.summary.slice(0, 240) : `ZIP archive containing ${files.length} files.`,
      files,
    };

    const buffer = await buildZipFromFiles(spec.files);
    return saveGeneratedFile({
      userId: params.userId,
      conversationId: params.conversationId,
      filename: `${spec.filenameSlug}.zip`,
      format: "zip",
      buffer,
      title: spec.title,
      summary: spec.summary,
    });
  }

  // Plain TXT / single code file
  const res = await createInteractionSafe({
    model: "gemini-3.5-flash-lite",
    input: `Create a clean, ready-to-save file matching the user's request.
Return STRICT JSON ONLY:
{"title":"Title","filename":"output.txt","summary":"1-2 sentence summary","content":"full file contents"}
Request: ${prompt}${ctxBlock}`,
    generation_config: { thinking_level: "minimal" },
    store: false,
  });
  const parsed = extractJsonObject(res.output_text ?? "");
  const content = typeof parsed?.content === "string" ? parsed.content : (res.output_text ?? prompt);
  const rawName = typeof parsed?.filename === "string" ? parsed.filename : format === "code" ? "script.py" : "notes.txt";
  const buffer = Buffer.from(content, "utf-8");
  return saveGeneratedFile({
    userId: params.userId,
    conversationId: params.conversationId,
    filename: rawName,
    format,
    buffer,
    title: typeof parsed?.title === "string" ? parsed.title.slice(0, 80) : rawName,
    summary: typeof parsed?.summary === "string" ? parsed.summary.slice(0, 240) : `Saved file ${rawName}.`,
  });
}

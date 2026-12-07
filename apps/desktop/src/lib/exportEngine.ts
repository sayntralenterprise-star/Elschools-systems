export type ExportFormat = 'pdf' | 'docx' | 'xlsx' | 'csv'

export interface ExportMetaItem {
  label: string
  value: string
}

export interface ExportSection {
  heading?: string
  meta?: ExportMetaItem[]
  headers: string[]
  rows: Array<Array<string | number>>
  footerNote?: string
}

export interface ExportDocumentSpec {
  filenameBase: string
  title: string
  subtitle?: string
  sheetName?: string
  orientation?: 'portrait' | 'landscape'
  pageBreakBetweenSections?: boolean
  sections: ExportSection[]
}

export const EXPORT_FORMAT_LABELS: Record<ExportFormat, string> = {
  pdf: 'PDF (.pdf)',
  docx: 'Word (.docx)',
  xlsx: 'Excel (.xlsx)',
  csv: 'CSV (.csv)',
}

const EXPORT_MIME_TYPES: Record<ExportFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv;charset=utf-8;',
}

const TEXT_ENCODER = new TextEncoder()

// ---------------------------------------------------------------------------
// Minimal Zero-Dependency ZIP Store Builder (CRC-32 + PKZIP 2.0)
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function buildStoredZip(entries: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const nameBytes = TEXT_ENCODER.encode(entry.name)
    const data = entry.data
    const crc = crc32(data)

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(localHeader.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true) // version needed
    lv.setUint16(6, 0x0800, true) // UTF-8 filename flag
    lv.setUint16(8, 0, true) // stored (no compression)
    lv.setUint16(10, 0, true) // mod time
    lv.setUint16(12, 0, true) // mod date
    lv.setUint32(14, crc, true)
    lv.setUint32(18, data.length, true)
    lv.setUint32(22, data.length, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true) // extra len
    localHeader.set(nameBytes, 30)

    localParts.push(localHeader, data)

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(centralHeader.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true) // version made by
    cv.setUint16(6, 20, true) // version needed
    cv.setUint16(8, 0x0800, true) // UTF-8 filename flag
    cv.setUint16(10, 0, true) // compression
    cv.setUint16(12, 0, true)
    cv.setUint16(14, 0, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, data.length, true)
    cv.setUint32(24, data.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true)
    cv.setUint16(32, 0, true)
    cv.setUint16(34, 0, true)
    cv.setUint16(36, 0, true)
    cv.setUint32(38, 0, true)
    cv.setUint32(42, offset, true)
    centralHeader.set(nameBytes, 46)

    centralParts.push(centralHeader)
    offset += localHeader.length + data.length
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, entries.length, true)
  ev.setUint16(10, entries.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)
  ev.setUint16(20, 0, true)

  const totalSize = offset + centralSize + eocd.length
  const out = new Uint8Array(totalSize)
  let pos = 0
  for (const part of localParts) {
    out.set(part, pos)
    pos += part.length
  }
  for (const part of centralParts) {
    out.set(part, pos)
    pos += part.length
  }
  out.set(eocd, pos)
  return out
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// ---------------------------------------------------------------------------
// 1. CSV Export Builder (UTF-8 BOM + RFC-4180)
// ---------------------------------------------------------------------------

function escapeCsvCell(raw: string | number): string {
  const s = String(raw ?? '')
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function buildCsvBytes(doc: ExportDocumentSpec): Uint8Array {
  const lines: string[] = []
  const multiSection = doc.sections.length > 1

  if (multiSection || doc.subtitle) {
    lines.push(escapeCsvCell(doc.title))
    if (doc.subtitle) {
      lines.push(escapeCsvCell(doc.subtitle))
    }
    lines.push('')
  }

  doc.sections.forEach((sec, idx) => {
    if (idx > 0) lines.push('')
    if (sec.heading) {
      lines.push(escapeCsvCell(sec.heading))
    }
    if (sec.meta && sec.meta.length > 0) {
      lines.push(sec.meta.map((m) => escapeCsvCell(`${m.label}: ${m.value}`)).join(','))
    }
    if (sec.headers.length > 0) {
      lines.push(sec.headers.map(escapeCsvCell).join(','))
    }
    for (const row of sec.rows) {
      lines.push(row.map(escapeCsvCell).join(','))
    }
    if (sec.footerNote) {
      lines.push(escapeCsvCell(sec.footerNote))
    }
  })

  return TEXT_ENCODER.encode(`\uFEFF${lines.join('\r\n')}`)
}

// ---------------------------------------------------------------------------
// 2. Excel (.xlsx) OpenXML Export Builder
// ---------------------------------------------------------------------------

function colIndexToLetter(indexZeroBased: number): string {
  let n = indexZeroBased + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[:\\/?*[\]]/g, ' ').trim() || 'Report'
  return cleaned.slice(0, 31)
}

export function buildXlsxBytes(doc: ExportDocumentSpec): Uint8Array {
  const sheetName = sanitizeSheetName(doc.sheetName ?? doc.title)
  const maxCols = Math.max(
    1,
    ...doc.sections.map((s) => Math.max(s.headers.length, ...(s.rows.map((r) => r.length) || [0])))
  )
  const colWidths = new Array<number>(maxCols).fill(14)

  const sheetRows: Array<{ cells: Array<{ val: string | number; style: number }> }> = []

  const pushRow = (values: Array<string | number>, style: number) => {
    values.forEach((v, idx) => {
      if (idx < colWidths.length) {
        colWidths[idx] = Math.min(48, Math.max(colWidths[idx]!, String(v ?? '').length + 4))
      }
    })
    sheetRows.push({ cells: values.map((val) => ({ val, style })) })
  }

  pushRow([doc.title], 1)
  if (doc.subtitle) {
    pushRow([doc.subtitle], 2)
  }
  pushRow([], 0)

  doc.sections.forEach((sec, sIdx) => {
    if (sIdx > 0) {
      pushRow([], 0)
    }
    if (sec.heading) {
      pushRow([sec.heading], 3)
    }
    if (sec.meta && sec.meta.length > 0) {
      pushRow(
        sec.meta.map((m) => `${m.label}: ${m.value}`),
        2
      )
    }
    if (sec.headers.length > 0) {
      pushRow(sec.headers, 4)
    }
    sec.rows.forEach((row, rIdx) => {
      pushRow(row, rIdx % 2 === 1 ? 5 : 6)
    })
    if (sec.footerNote) {
      pushRow([sec.footerNote], 2)
    }
  })

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('')

  const rowsXml = sheetRows
    .map((row, rIdx) => {
      const rNum = rIdx + 1
      if (row.cells.length === 0) return `<row r="${rNum}"/>`
      const cellsXml = row.cells
        .map((cell, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${rNum}`
          if (typeof cell.val === 'number' && Number.isFinite(cell.val)) {
            return `<c r="${ref}" s="${cell.style}" t="n"><v>${cell.val}</v></c>`
          }
          return `<c r="${ref}" s="${cell.style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(
            String(cell.val ?? '')
          )}</t></is></c>`
        })
        .join('')
      return `<row r="${rNum}">${cellsXml}</row>`
    })
    .join('')

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF132944"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF132944"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
  </cellXfs>
</styleSheet>`

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
</worksheet>`

  return buildStoredZip([
    { name: '[Content_Types].xml', data: TEXT_ENCODER.encode(contentTypesXml) },
    { name: '_rels/.rels', data: TEXT_ENCODER.encode(relsXml) },
    { name: 'xl/workbook.xml', data: TEXT_ENCODER.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: TEXT_ENCODER.encode(workbookRelsXml) },
    { name: 'xl/styles.xml', data: TEXT_ENCODER.encode(stylesXml) },
    { name: 'xl/worksheets/sheet1.xml', data: TEXT_ENCODER.encode(sheet1Xml) },
  ])
}

// ---------------------------------------------------------------------------
// 3. Word (.docx) OpenXML Export Builder
// ---------------------------------------------------------------------------

function buildDocxParagraph(
  text: string,
  opts?: { bold?: boolean; sizeHalfPt?: number; color?: string; spaceAfter?: number }
): string {
  const boldXml = opts?.bold ? '<w:b/>' : ''
  const sz = opts?.sizeHalfPt ?? 20
  const color = opts?.color ?? '0F172A'
  const spaceAfter = opts?.spaceAfter ?? 80
  return `<w:p>
    <w:pPr><w:spacing w:after="${spaceAfter}"/></w:pPr>
    <w:r>
      <w:rPr>${boldXml}<w:color w:val="${color}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>
      <w:t xml:space="preserve">${escapeXml(text)}</w:t>
    </w:r>
  </w:p>`
}

function buildDocxTable(headers: string[], rows: Array<Array<string | number>>): string {
  const colCount = Math.max(1, headers.length)
  const colTwips = Math.floor(9600 / colCount)

  const renderRow = (cells: Array<string | number>, isHeader: boolean, shaded: boolean) => {
    const shd = isHeader ? '132944' : shaded ? 'F8FAFC' : 'FFFFFF'
    const textColor = isHeader ? 'FFFFFF' : '0F172A'
    const boldXml = isHeader ? '<w:b/>' : ''
    const trPr = isHeader ? '<w:trPr><w:tblHeader/></w:trPr>' : ''

    const tcXml = cells
      .map(
        (val) => `<w:tc>
        <w:tcPr>
          <w:tcW w:w="${colTwips}" w:type="dxa"/>
          <w:shd w:val="clear" w:color="auto" w:fill="${shd}"/>
          <w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tcMar>
        </w:tcPr>
        <w:p>
          <w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>
          <w:r>
            <w:rPr>${boldXml}<w:color w:val="${textColor}"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>
            <w:t xml:space="preserve">${escapeXml(String(val ?? ''))}</w:t>
          </w:r>
        </w:p>
      </w:tc>`
      )
      .join('')

    return `<w:tr>${trPr}${tcXml}</w:tr>`
  }

  const headerXml = headers.length > 0 ? renderRow(headers, true, false) : ''
  const bodyXml = rows.map((r, i) => renderRow(r, false, i % 2 === 1)).join('')

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="9600" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
      </w:tblBorders>
    </w:tblPr>
    ${headerXml}
    ${bodyXml}
  </w:tbl>`
}

export function buildDocxBytes(doc: ExportDocumentSpec): Uint8Array {
  const maxCols = Math.max(1, ...doc.sections.map((s) => s.headers.length))
  const isLandscape = (doc.orientation ?? (maxCols >= 6 ? 'landscape' : 'portrait')) === 'landscape'
  const bodyChunks: string[] = []

  bodyChunks.push(buildDocxParagraph(doc.title, { bold: true, sizeHalfPt: 32, color: '132944', spaceAfter: 60 }))
  if (doc.subtitle) {
    bodyChunks.push(buildDocxParagraph(doc.subtitle, { sizeHalfPt: 20, color: '64748B', spaceAfter: 160 }))
  }

  doc.sections.forEach((sec, idx) => {
    if (idx > 0 && doc.pageBreakBetweenSections) {
      bodyChunks.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')
    }
    if (sec.heading) {
      bodyChunks.push(buildDocxParagraph(sec.heading, { bold: true, sizeHalfPt: 24, color: '132944', spaceAfter: 80 }))
    }
    if (sec.meta && sec.meta.length > 0) {
      bodyChunks.push(
        buildDocxParagraph(
          sec.meta.map((m) => `${m.label}: ${m.value}`).join('   |   '),
          { sizeHalfPt: 18, color: '334155', spaceAfter: 100 }
        )
      )
    }
    if (sec.headers.length > 0 || sec.rows.length > 0) {
      bodyChunks.push(buildDocxTable(sec.headers, sec.rows))
      bodyChunks.push('<w:p><w:pPr><w:spacing w:after="120"/></w:pPr></w:p>')
    }
    if (sec.footerNote) {
      bodyChunks.push(buildDocxParagraph(sec.footerNote, { sizeHalfPt: 18, color: '475569', spaceAfter: 120 }))
    }
  })

  const pgSzXml = isLandscape
    ? '<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>'
    : '<w:pgSz w:w="12240" w:h="15840"/>'

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyChunks.join('\n')}
    <w:sectPr>
      ${pgSzXml}
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`

  return buildStoredZip([
    { name: '[Content_Types].xml', data: TEXT_ENCODER.encode(contentTypesXml) },
    { name: '_rels/.rels', data: TEXT_ENCODER.encode(relsXml) },
    { name: 'word/_rels/document.xml.rels', data: TEXT_ENCODER.encode(docRelsXml) },
    { name: 'word/document.xml', data: TEXT_ENCODER.encode(documentXml) },
  ])
}

// ---------------------------------------------------------------------------
// 4. Native PDF 1.4 Generator (Multi-page, Portrait/Landscape, Helvetica)
// ---------------------------------------------------------------------------

function toPdfAscii(input: string): string {
  return input
    .replace(/·/g, '|')
    .replace(/[—–]/g, '-')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/°/g, ' deg')
    .replace(/[^\x20-\x7E]/g, ' ')
}

function pdfStr(input: string): string {
  const safe = toPdfAscii(input)
  return `(${safe.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')})`
}

function fitText(text: string, maxChars: number): string {
  const safe = toPdfAscii(text)
  if (safe.length <= maxChars) return safe
  if (maxChars <= 3) return safe.slice(0, maxChars)
  return `${safe.slice(0, maxChars - 2)}..`
}

export function buildPdfBytes(doc: ExportDocumentSpec): Uint8Array {
  const maxCols = Math.max(1, ...doc.sections.map((s) => s.headers.length))
  const isLandscape = (doc.orientation ?? (maxCols >= 6 ? 'landscape' : 'portrait')) === 'landscape'
  const pageWidth = isLandscape ? 842 : 595
  const pageHeight = isLandscape ? 595 : 842
  const marginX = 36
  const marginBottom = 42
  const contentWidth = pageWidth - marginX * 2

  const pages: string[][] = []
  let cmds: string[] = []
  let y = pageHeight

  const startNewPage = (drawBanner: boolean) => {
    cmds = []
    pages.push(cmds)
    if (drawBanner) {
      const bannerH = doc.subtitle ? 56 : 42
      cmds.push('0.075 0.161 0.267 rg') // #132944
      cmds.push(`0 ${pageHeight - bannerH} ${pageWidth} ${bannerH} re f`)
      cmds.push('1 1 1 rg')
      cmds.push(`BT /F2 14 Tf ${marginX} ${pageHeight - 26} Td ${pdfStr(fitText(doc.title, 85))} Tj ET`)
      if (doc.subtitle) {
        cmds.push('0.82 0.88 0.96 rg')
        cmds.push(`BT /F1 9 Tf ${marginX} ${pageHeight - 43} Td ${pdfStr(fitText(doc.subtitle, 115))} Tj ET`)
      }
      y = pageHeight - bannerH - 22
    } else {
      y = pageHeight - 40
    }
  }

  startNewPage(true)

  const computeColWidths = (headers: string[], rows: Array<Array<string | number>>): number[] => {
    const n = Math.max(1, headers.length)
    const weights = headers.map((h, colIdx) => {
      let maxLen = h.length
      for (const r of rows.slice(0, 40)) {
        const len = String(r[colIdx] ?? '').length
        if (len > maxLen) maxLen = len
      }
      return Math.min(34, Math.max(6, maxLen))
    })
    const sum = weights.reduce((a, b) => a + b, 0) || n
    return weights.map((w) => (w / sum) * contentWidth)
  }

  const drawTableHeader = (headers: string[], colWidths: number[]) => {
    const rowH = 20
    cmds.push('0.106 0.212 0.365 rg') // #1B365D
    cmds.push(`${marginX} ${y - rowH} ${contentWidth} ${rowH} re f`)
    cmds.push('1 1 1 rg')
    let x = marginX + 5
    headers.forEach((h, idx) => {
      const cw = colWidths[idx] ?? contentWidth / headers.length
      const maxChars = Math.max(4, Math.floor((cw - 8) / 4.7))
      cmds.push(`BT /F2 8.5 Tf ${x.toFixed(1)} ${y - 13} Td ${pdfStr(fitText(h, maxChars))} Tj ET`)
      x += cw
    })
    y -= rowH
  }

  doc.sections.forEach((sec, secIdx) => {
    if (secIdx > 0) {
      if (doc.pageBreakBetweenSections || y < marginBottom + 80) {
        startNewPage(true)
      } else {
        y -= 14
      }
    }

    if (sec.heading) {
      if (y < marginBottom + 60) startNewPage(false)
      cmds.push('0.075 0.161 0.267 rg')
      cmds.push(`BT /F2 11 Tf ${marginX} ${y} Td ${pdfStr(fitText(sec.heading, 95))} Tj ET`)
      y -= 16
    }

    if (sec.meta && sec.meta.length > 0) {
      if (y < marginBottom + 40) startNewPage(false)
      const metaLine = sec.meta.map((m) => `${m.label}: ${m.value}`).join('   |   ')
      cmds.push('0.39 0.45 0.55 rg')
      cmds.push(`BT /F1 8.5 Tf ${marginX} ${y} Td ${pdfStr(fitText(metaLine, 120))} Tj ET`)
      y -= 14
    }

    if (sec.headers.length > 0) {
      const colWidths = computeColWidths(sec.headers, sec.rows)
      if (y < marginBottom + 44) startNewPage(false)
      drawTableHeader(sec.headers, colWidths)

      const rowH = 18
      sec.rows.forEach((row, rIdx) => {
        if (y - rowH < marginBottom) {
          startNewPage(false)
          drawTableHeader(sec.headers, colWidths)
        }
        if (rIdx % 2 === 1) {
          cmds.push('0.973 0.980 0.988 rg')
          cmds.push(`${marginX} ${y - rowH} ${contentWidth} ${rowH} re f`)
        }
        cmds.push('0.88 0.91 0.94 RG 0.4 w')
        cmds.push(`${marginX} ${y - rowH} m ${marginX + contentWidth} ${y - rowH} l S`)

        cmds.push('0.06 0.09 0.16 rg')
        let x = marginX + 5
        sec.headers.forEach((_, cIdx) => {
          const cw = colWidths[cIdx] ?? contentWidth / sec.headers.length
          const maxChars = Math.max(4, Math.floor((cw - 8) / 4.4))
          const valStr = fitText(String(row[cIdx] ?? ''), maxChars)
          cmds.push(`BT /F1 8 Tf ${x.toFixed(1)} ${y - 12} Td ${pdfStr(valStr)} Tj ET`)
          x += cw
        })
        y -= rowH
      })
    }

    if (sec.footerNote) {
      y -= 14
      if (y < marginBottom) startNewPage(false)
      cmds.push('0.28 0.33 0.41 rg')
      cmds.push(`BT /F1 8.5 Tf ${marginX} ${y} Td ${pdfStr(fitText(sec.footerNote, 115))} Tj ET`)
      y -= 10
    }
  })

  // Stamp footer with Page X of Y
  const totalPages = pages.length
  pages.forEach((pageCmds, idx) => {
    pageCmds.push('0.55 0.60 0.68 rg')
    pageCmds.push(`BT /F1 8 Tf ${marginX} 20 Td ${pdfStr(`${doc.title}  -  Page ${idx + 1} of ${totalPages}`)} Tj ET`)
  })

  // Assemble PDF Objects: 1=Catalog, 2=Pages, 3=Helvetica, 4=Helvetica-Bold, 5..=Page + Content
  const objects: string[] = []
  objects.push('<< /Type /Catalog /Pages 2 0 R >>')

  const pageObjectIds: number[] = []
  const pageContentPairs: string[] = []
  let nextObjId = 5

  for (const pageCmds of pages) {
    const pageObjId = nextObjId++
    const contentObjId = nextObjId++
    pageObjectIds.push(pageObjId)

    const streamBody = pageCmds.join('\n')
    const streamByteLen = TEXT_ENCODER.encode(streamBody).length

    pageContentPairs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>`
    )
    pageContentPairs.push(`<< /Length ${streamByteLen} >>\nstream\n${streamBody}\nendstream`)
  }

  objects.push(`<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`)
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')
  objects.push(...pageContentPairs)

  const headerBytes = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
  ])
  const chunks: Uint8Array[] = [headerBytes]
  const offsets: number[] = [0]
  let byteOffset = headerBytes.length

  objects.forEach((body, idx) => {
    const objId = idx + 1
    offsets.push(byteOffset)
    const block = TEXT_ENCODER.encode(`${objId} 0 obj\n${body}\nendobj\n`)
    chunks.push(block)
    byteOffset += block.length
  })

  const xrefStart = byteOffset
  const xrefLines = [
    `xref`,
    `0 ${objects.length + 1}`,
    `0000000000 65535 f `,
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n `),
    `trailer`,
    `<< /Size ${objects.length + 1} /Root 1 0 R >>`,
    `startxref`,
    `${xrefStart}`,
    `%%EOF\n`,
  ].join('\n')

  chunks.push(TEXT_ENCODER.encode(xrefLines))

  const totalLen = chunks.reduce((s, c) => s + c.length, 0)
  const pdfBytes = new Uint8Array(totalLen)
  let pos = 0
  for (const c of chunks) {
    pdfBytes.set(c, pos)
    pos += c.length
  }
  return pdfBytes
}

// ---------------------------------------------------------------------------
// Public Entry Point
// ---------------------------------------------------------------------------

export function buildExportBytes(doc: ExportDocumentSpec, format: ExportFormat): Uint8Array {
  switch (format) {
    case 'pdf':
      return buildPdfBytes(doc)
    case 'docx':
      return buildDocxBytes(doc)
    case 'xlsx':
      return buildXlsxBytes(doc)
    case 'csv':
    default:
      return buildCsvBytes(doc)
  }
}

export function exportDocument(
  doc: ExportDocumentSpec,
  format: ExportFormat
): { filename: string; formatLabel: string } {
  const bytes = buildExportBytes(doc, format)
  const cleanBase = doc.filenameBase.replace(/\.[a-z0-9]+$/i, '')
  const filename = `${cleanBase}.${format}`
  const blob = new Blob([new Uint8Array(bytes)], { type: EXPORT_MIME_TYPES[format] })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
  return { filename, formatLabel: EXPORT_FORMAT_LABELS[format] }
}

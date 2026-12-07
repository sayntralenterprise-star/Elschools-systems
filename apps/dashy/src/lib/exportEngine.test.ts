import { describe, expect, it } from 'vitest'
import {
  buildCsvBytes,
  buildDocxBytes,
  buildPdfBytes,
  buildXlsxBytes,
  type ExportDocumentSpec,
} from './exportEngine'

const SAMPLE_DOC: ExportDocumentSpec = {
  filenameBase: 'sample-report',
  title: 'LMSTICK Academy — Assessment Summary',
  subtitle: '2025 Term 2 · Uganda UCE',
  sheetName: 'Term 2 Marks',
  sections: [
    {
      heading: 'Physics Marks Sheet',
      meta: [
        { label: 'Class', value: 'S.4 Science' },
        { label: 'Pass Mark', value: '50%' },
      ],
      headers: ['Student ID', 'Student Name', 'Total (%)', 'Grade', 'Remark'],
      rows: [
        ['2150', 'Mitchell C. Shay', 92, 'D1', 'Excellent, steady'],
        ['2151', 'Daniel T. Brooks', 78, 'C3', 'Quoted "good" effort'],
      ],
      footerNote: 'Decision: Promoted ≥ 50%',
    },
  ],
}

describe('exportEngine', () => {
  it('builds UTF-8 BOM RFC-4180 CSV bytes', () => {
    const bytes = buildCsvBytes(SAMPLE_DOC)
    expect(bytes[0]).toBe(0xef)
    expect(bytes[1]).toBe(0xbb)
    expect(bytes[2]).toBe(0xbf)
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)
    expect(text.startsWith('\uFEFF')).toBe(true)
    expect(text).toContain('Physics Marks Sheet')
    expect(text).toContain('"Excellent, steady"')
    expect(text).toContain('"Quoted ""good"" effort"')
  })

  it('builds a valid OpenXML XLSX ZIP archive', () => {
    const bytes = buildXlsxBytes(SAMPLE_DOC)
    expect(bytes[0]).toBe(0x50) // P
    expect(bytes[1]).toBe(0x4b) // K
    expect(bytes[2]).toBe(0x03)
    expect(bytes[3]).toBe(0x04)

    const ascii = new TextDecoder('latin1').decode(bytes)
    expect(ascii).toContain('[Content_Types].xml')
    expect(ascii).toContain('xl/workbook.xml')
    expect(ascii).toContain('xl/worksheets/sheet1.xml')
    expect(ascii).toContain('Mitchell C. Shay')
  })

  it('builds a valid OpenXML DOCX ZIP archive with page breaks for multi-section docs', () => {
    const batchDoc: ExportDocumentSpec = {
      ...SAMPLE_DOC,
      pageBreakBetweenSections: true,
      sections: [
        ...SAMPLE_DOC.sections,
        {
          heading: 'Chemistry Marks Sheet',
          headers: ['Student ID', 'Score'],
          rows: [['2150', 88]],
        },
      ],
    }
    const bytes = buildDocxBytes(batchDoc)
    expect(bytes[0]).toBe(0x50)
    expect(bytes[1]).toBe(0x4b)

    const ascii = new TextDecoder('latin1').decode(bytes)
    expect(ascii).toContain('word/document.xml')
    expect(ascii).toContain('<w:tbl>')
    expect(ascii).toContain('<w:br w:type="page"/>')
    expect(ascii).toContain('Chemistry Marks Sheet')
  })

  it('builds a valid multi-page PDF 1.4 binary and normalizes Unicode punctuation', () => {
    const manyRowsDoc: ExportDocumentSpec = {
      ...SAMPLE_DOC,
      sections: [
        {
          heading: 'Large Roster',
          headers: ['ID', 'Learner', 'Average', 'Grade', 'Standing', 'Notes'],
          rows: Array.from({ length: 48 }, (_, i) => [
            `ID-${i + 1}`,
            `Learner ${i + 1}`,
            80 + (i % 15),
            'A',
            'Promoted',
            'Progress ≥ target',
          ]),
        },
      ],
    }

    const bytes = buildPdfBytes(manyRowsDoc)
    const ascii = new TextDecoder('latin1').decode(bytes)
    expect(ascii.startsWith('%PDF-1.4')).toBe(true)
    expect(ascii).toContain('\nxref\n')
    expect(ascii).toContain('\ntrailer\n')
    expect(ascii.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(ascii).toContain('/Count 2')
    expect(ascii).toContain('Progress >= target')
    expect(ascii).toContain('Page 1 of 2')
    expect(ascii).toContain('Page 2 of 2')
  })
})

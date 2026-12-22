import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { extractText, getDocumentProxy } from 'unpdf'

const XML_ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' }

/** Dosyanın metni: biçime göre tablo, PDF, Office belgesi, zip listesi ya da düz metin. */
export async function fileText(full: string): Promise<string> {
  const ext = extname(full).toLowerCase()
  if (ext === '.xlsx') {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.readFile(full)
    return wb.worksheets.map((s) => `## ${s.name}\n${s.getSheetValues().filter(Boolean).map((r) => (r as unknown[]).slice(1).map((v) => (typeof v === 'object' && v ? JSON.stringify(v) : (v ?? ''))).join('\t')).join('\n')}`).join('\n\n')
  }
  if (ext === '.pdf') {
    const { totalPages, text } = await extractText(await getDocumentProxy(new Uint8Array(await readFile(full))), { mergePages: false })
    const out = text.map((t, i) => `--- page ${i + 1}/${totalPages} ---\n${t}`).join('\n')
    return out.replace(/--- page \d+\/\d+ ---\s*/g, '').trim() ? out : '(This PDF has no text layer, it is scanned. Open it in a tab and use look_at_page.)'
  }
  if (['.docx', '.pptx', '.zip'].includes(ext)) {
    const zip = await JSZip.loadAsync(await readFile(full))
    const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir)
    if (ext === '.zip') return `Zip entries:\n${names.join('\n')}`
    // Word paragrafları / slayt metinleri: XML etiketleri atılıyor, paragraf sonları korunuyor.
    const slideNo = (n: string) => Number(/(\d+)\.xml$/.exec(n)![1])
    const parts = ext === '.docx' ? ['word/document.xml'] : names.filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((x, y) => slideNo(x) - slideNo(y))
    const texts = await Promise.all(
      parts.map(async (n) => ((await zip.file(n)?.async('string')) ?? '').replace(/<\/(w:p|a:p)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|apos|amp);/g, (m) => XML_ENTITIES[m])),
    )
    return texts.map((t, i) => (ext === '.pptx' ? `--- slide ${i + 1} ---\n${t}` : t)).join('\n')
  }
  const buf = await readFile(full)
  if (buf.subarray(0, 8000).includes(0)) throw new Error(`Unsupported binary file (${ext || 'no extension'}).`)
  return buf.toString('utf8')
}

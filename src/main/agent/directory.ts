import type { SocialAccount } from '../../shared/types.ts'
import { byGroup, fold, hasWords } from '../../shared/groups.ts'

/**
 * **Tarayıcı dizini**: agent'ın ve MCP istemcilerinin gördüğü tarayıcı listesi. Gruba göre süzme, gizlileri
 * ayıklama ve grup içinde arama burada, saf fonksiyonlarla (`list_browsers`, `search_browsers`, `search_history`
 * ve sistem istemi aynı kuralı kullanıyor).
 */
export type DirTab = { tab_id?: string; title?: string; url: string; active?: boolean; [k: string]: unknown }
export type DirBrowser = {
  browser_id: string
  kind: 'app' | 'chrome'
  name: string
  /** Kendi grubu ve içindeki hesapların grupları (bir Chrome'da birden çok hesap olabilir). */
  groups: string[]
  hidden: boolean
  accounts: { handle: string; platform: string }[]
  note: string
  tabs: DirTab[]
}
export type Scope = { group?: string; include_hidden?: boolean }

/** Tarayıcıdaki hesaplar ve grupları. */
export function membersOf(browserId: string, own: string, accounts: SocialAccount[]) {
  const here = accounts.filter((a) => a.browserId === browserId)
  return {
    accounts: here.map((a) => ({ handle: `@${a.handle}`, platform: a.platform })),
    groups: byGroup([own, ...here.map((a) => a.group)].filter(Boolean), (x) => x).map((g) => g.name),
  }
}

/** Bütün gruplar, kaç tarayıcı taşıdıkları ve kaçının gizli olduğu. */
export function groupsOf(list: DirBrowser[]): { name: string; browsers: number; hidden: number }[] {
  return byGroup(
    list.flatMap((b) => b.groups.map((name) => ({ name, hidden: b.hidden }))),
    (x) => x.name,
  ).map((g) => ({ name: g.name, browsers: g.items.length, hidden: g.items.filter((x) => x.hidden).length }))
}

/**
 * Grubun görünür tarayıcıları ve dışarıda kalan gizli sayısı. Olmayan grup hatadır ve var olanları sayar: boş liste
 * "bu müşteride bir şey yok" sanılmasın. `only`: görev tek tarayıcıya kilitli, yalnız o görünür.
 */
export function inScope<B extends DirBrowser>(list: B[], s: Scope, only?: string): { browsers: B[]; hidden: number } {
  if (only) return { browsers: list.filter((b) => b.browser_id === only), hidden: 0 }
  const wanted = s.group?.trim() ? fold(s.group.trim()) : null
  const members = wanted === null ? list : list.filter((b) => b.groups.some((g) => fold(g) === wanted))
  if (wanted !== null && !members.length) {
    const names = groupsOf(list).map((g) => `"${g.name}"`)
    throw new Error(`No browser group "${s.group}". ${names.length ? `Groups: ${names.join(', ')}.` : 'There are no groups yet: update_browser with group puts a browser in one.'}`)
  }
  const browsers = s.include_hidden ? members : members.filter((b) => !b.hidden)
  return { browsers, hidden: members.length - browsers.length }
}

export const hiddenHint = (n: number) => (n ? `${n} hidden browser(s) left out; include_hidden=true adds them.` : undefined)

export type Match = { where: 'browser' | 'tab' | 'page' | 'history'; tab_id?: string; title?: string; url?: string; text?: string; when?: string }

/** Tarayıcının adı, notu, hesapları ve sekmelerinin başlık/adreslerinde arar. */
export function matchBrowser(b: DirBrowser, query: string): Match[] {
  const about = [b.name, b.note, ...b.accounts.map((a) => `${a.handle} ${a.platform}`)].join(' ')
  return [
    ...(hasWords(about, query) ? [{ where: 'browser' as const, ...(b.note && hasWords(b.note, query) && { text: b.note.slice(0, 300) }) }] : []),
    ...b.tabs.filter((t) => hasWords(`${t.title ?? ''} ${t.url}`, query)).map((t) => ({ where: 'tab' as const, tab_id: t.tab_id, title: t.title, url: t.url })),
  ]
}

const SNIPPET = 240
/** Sayfa metninde sorgunun bütün sözcüklerini taşıyan satırlar, en çok `max`. */
export function snippets(text: string, query: string, max = 3): string[] {
  const first = fold(query).trim().split(/\s+/)[0]
  const out: string[] = []
  for (const line of text.split('\n')) {
    if (out.length === max) break
    if (!line.trim() || !hasWords(line, query)) continue
    const s = line.trim()
    const from = s.length > SNIPPET ? Math.max(0, fold(s).indexOf(first) - 60) : 0
    out.push(`${from ? '…' : ''}${s.slice(from, from + SNIPPET)}${from + SNIPPET < s.length ? '…' : ''}`)
  }
  return out
}

import { Eye, EyeOff, NotebookPen, Power, Search } from 'lucide-react'
import { useState } from 'react'
import { platformOf } from '../../shared/platforms.ts'
import { byGroup, hasWords, sameGroup } from '../../shared/groups.ts'
import type { BrowserInfo, SocialAccount } from '../../shared/types.ts'
import { api, errorText, useBrowsers, useConnections } from './hooks.ts'
import { t } from './i18n.ts'
import { toast } from './Toast.tsx'
import { serverError } from './ui.tsx'

/** Tarayıcı grupları: şerit, "Bütün tarayıcılar" listesi ve yeni sekme penceresinin ortak parçaları. */

/** Gruba koyar; sosyal hesabın tarayıcısında grup sunucuda değiştiği için hata olabilir. */
export const moveToGroup = (id: string, group: string) => void api().browsers.setGroup(id, group).catch((e) => toast(serverError(errorText(e)), 'error'))

const COLLAPSED = 'share97:browsers:collapsed'
/** Şeritte daraltılmış gruplar (bu bilgisayarda hatırlanır). */
export function useCollapsedGroups(): [string[], (name: string) => void] {
  const [names, setNames] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(COLLAPSED) ?? '[]') as unknown
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return []
    }
  })
  const toggle = (name: string) => {
    const next = names.some((x) => sameGroup(x, name)) ? names.filter((x) => !sameGroup(x, name)) : [...names, name]
    setNames(next)
    try {
      localStorage.setItem(COLLAPSED, JSON.stringify(next))
    } catch {}
  }
  return [names, toggle]
}

/** Bilinen grup adları: tarayıcıların ve hesapların. */
export function useGroupNames(): string[] {
  const { browsers } = useBrowsers()
  const accounts = useConnections()?.accounts ?? []
  return byGroup([...browsers.map((b) => b.group), ...accounts.map((a) => a.group)].filter(Boolean), (x) => x).map((g) => g.name)
}

const accountOf = (b: BrowserInfo, accounts: SocialAccount[]) => accounts.find((a) => a.browserId === b.id)
export const platformName = (b: BrowserInfo, accounts: SocialAccount[]) => {
  const a = accountOf(b, accounts)
  return a ? (platformOf(a.platform)?.label ?? a.platform) : ''
}

/** Arama ve gizliler: ada, nota, gruba, hesaba ve adrese bakar. */
export function useBrowserFilter(browsers: BrowserInfo[]) {
  const accounts = useConnections()?.accounts ?? []
  const [query, setQuery] = useState('')
  const [showHidden, setShowHidden] = useState(false)
  const found = browsers.filter((b) => hasWords(`${b.name} ${b.note} ${b.group} ${accountOf(b, accounts)?.handle ?? ''} ${platformName(b, accounts)} ${b.lastUrl ?? ''}`, query))
  return { accounts, query, setQuery, showHidden, setShowHidden, hidden: found.filter((b) => b.hidden).length, list: found.filter((b) => showHidden || !b.hidden) }
}
type Filter = ReturnType<typeof useBrowserFilter>

export function FilterBar({ filter: f }: { filter: Filter }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-muted/70 bg-bg px-3 py-1.5 text-sm focus-within:border-brand">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <input autoFocus value={f.query} onChange={(e) => f.setQuery(e.target.value)} placeholder={t.searchBrowsers} aria-label={t.searchBrowsers} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
      </label>
      {f.hidden > 0 && (
        <button type="button" aria-pressed={f.showHidden} className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs hover:text-fg ${f.showHidden ? 'border-brand text-fg' : 'border-line-2 text-muted'}`} onClick={() => f.setShowHidden(!f.showHidden)}>
          {f.showHidden ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />} {t.hiddenCount(f.hidden)}
        </button>
      )}
    </div>
  )
}

/** Grup başlığı: adı, sayısı ve bütün grubu gizle / göster (`all`: aramadan bağımsız bütün üyeler). */
export function GroupHead({ name, count, all }: { name: string; count: number; all: BrowserInfo[] }) {
  const hide = all.some((b) => !b.hidden)
  const label = hide ? t.hideGroup : t.unhideGroup
  return (
    <div className="flex items-center gap-2 px-3 pb-1 pt-2 text-xs text-muted">
      <h4 className="min-w-0 truncate font-sans font-medium normal-case tracking-normal text-fg-2">{name || t.conn.noGroup}</h4>
      <span>{count}</span>
      {all.length > 0 && name && (
        <button type="button" className="ms-auto rounded p-1 hover:bg-panel hover:text-fg" aria-label={`${label}: ${name}`} title={`${label}. ${t.hideHint}`} onClick={() => all.forEach((b) => void api().browsers.update(b.id, { hidden: hide }))}>
          {hide ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </button>
      )}
    </div>
  )
}

export function HideButton({ browser: b, className }: { browser: BrowserInfo; className: string }) {
  const label = b.hidden ? t.unhide : t.hide
  return (
    <button type="button" className={className} aria-label={`${label}: ${b.name}`} title={`${label}. ${t.hideHint}`} onClick={() => void api().browsers.update(b.id, { hidden: !b.hidden })}>
      {b.hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
    </button>
  )
}

const ROW_ACTION = 'rounded p-1.5 text-muted opacity-0 hover:text-fg focus:opacity-100 group-hover:opacity-100'

/** Şeritteki ok: bütün tarayıcılar gruplarıyla; aranır, açılır, düzenlenir, gizlenir. */
export function BrowserList({ browsers, onDone, onEdit }: { browsers: BrowserInfo[]; onDone: () => void; onEdit: (id: string) => void }) {
  const filter = useBrowserFilter(browsers)
  const groups = byGroup(filter.list, (b) => b.group)
  return (
    <>
      <FilterBar filter={filter} />
      {!groups.length && <p className="px-3 py-3 text-xs text-muted">{t.noBrowserMatch}</p>}
      {groups.map((g) => (
        <section key={g.name}>
          {(g.name || groups.length > 1) && <GroupHead name={g.name} count={g.items.length} all={browsers.filter((b) => sameGroup(b.group, g.name))} />}
          {g.items.map((b) => (
            <div key={b.id} className={`group flex items-center rounded-lg pe-1 hover:bg-panel ${b.hidden ? 'opacity-60' : ''}`}>
              <button type="button" className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-start text-sm" onClick={() => (void api().browsers.activate(b.id), onDone())}>
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: b.color, opacity: b.open ? 1 : 0.4 }} />
                <span className={`min-w-0 flex-1 truncate ${b.open ? '' : 'text-muted'}`}>{b.name}</span>
                <span className="shrink-0 text-xs text-muted">{b.open ? t.tabs(b.tabs.length) : t.closed}</span>
              </button>
              <HideButton browser={b} className={ROW_ACTION} />
              <button type="button" className={ROW_ACTION} aria-label={`${t.editBrowser}: ${b.name}`} title={t.editBrowser} onClick={() => onEdit(b.id)}>
                <NotebookPen className="size-3.5" />
              </button>
              {b.open && (
                <button type="button" className={ROW_ACTION} aria-label={`${t.closeBrowser}: ${b.name}`} title={t.closeBrowser} onClick={() => void api().browsers.close(b.id)}>
                  <Power className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </section>
      ))}
    </>
  )
}

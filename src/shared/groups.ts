/**
 * **Tarayıcı grupları.** Grup düz bir addır (müşteri, marka, iş): boş ad "grupsuz". Sosyal hesabın tarayıcısında
 * hesabın grubu geçerlidir (sunucuda, bkz. `accounts.ts` `setBrowserGroup`), öbürlerinde bu cihazda saklanır.
 */
export const GROUP_MAX = 60
export const cleanGroup = (v: string) => v.replace(/\s+/g, ' ').trim().slice(0, GROUP_MAX)

/** Karşılaştırma biçimi: büyük/küçük harf, aksan ve Türkçe ı/İ farkı yok ("İçerik" = "icerik"). */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i')

export const sameGroup = (a: string, b: string) => fold(a) === fold(b)

/** Sorgunun bütün sözcükleri metinde geçiyor mu; boş sorgu her şeye uyar. */
export function hasWords(text: string, query: string): boolean {
  const t = fold(text)
  return fold(query).split(/\s+/).every((w) => t.includes(w))
}

/** Gruplara böler: gruplar ilk görüldükleri sırada, grupsuzlar (`''`) en sonda; öğelerin sırası korunur. */
export function byGroup<T>(list: T[], nameOf: (x: T) => string): { name: string; items: T[] }[] {
  const out = new Map<string, { name: string; items: T[] }>()
  for (const x of list) {
    const key = fold(nameOf(x))
    const g = out.get(key)
    if (g) g.items.push(x)
    else out.set(key, { name: nameOf(x), items: [x] })
  }
  return [...out.values()].sort((a, b) => Number(!a.name) - Number(!b.name))
}

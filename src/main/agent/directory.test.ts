import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byGroup, cleanGroup, hasWords } from '../../shared/groups.ts'
import type { SocialAccount } from '../../shared/types.ts'
import { groupsOf, inScope, matchBrowser, membersOf, snippets, type DirBrowser } from './directory.ts'

const br = (id: string, groups: string[], o: Partial<DirBrowser> = {}): DirBrowser => ({ browser_id: id, kind: 'app', name: id, groups, hidden: false, accounts: [], note: '', tabs: [], ...o })
const list = [br('a', ['İş']), br('b', ['Kahve'], { hidden: true }), br('c', ['iş'], { hidden: true }), br('d', [])]

test('groups: same name in another case is one group, ungrouped comes last, order is kept', () => {
  assert.deepEqual(byGroup(['', 'B', 'a', 'b'], (x) => x), [{ name: 'B', items: ['B', 'b'] }, { name: 'a', items: ['a'] }, { name: '', items: [''] }])
  assert.equal(cleanGroup('  Acme \n Ltd '), 'Acme Ltd')
  assert.ok(hasWords('IŞIK İçerik takvimi', 'icerik ışık'))
  assert.deepEqual(groupsOf(list), [{ name: 'İş', browsers: 2, hidden: 1 }, { name: 'Kahve', browsers: 1, hidden: 1 }])
})

test('scope: hidden ones are left out but counted, an unknown group names the real ones', () => {
  assert.deepEqual(inScope(list, {}).browsers.map((b) => b.browser_id), ['a', 'd'])
  assert.equal(inScope(list, {}).hidden, 2)
  assert.deepEqual(inScope(list, { group: 'is', include_hidden: true }).browsers.map((b) => b.browser_id), ['a', 'c'])
  assert.deepEqual(inScope(list, { group: 'Kahve' }), { browsers: [], hidden: 1 })
  assert.throws(() => inScope(list, { group: 'Yok' }), /"İş", "Kahve"/)
})

test('scope: a task locked to one browser sees only that one, even when it is hidden', () => {
  assert.deepEqual(inScope(list, { group: 'İş' }, 'b').browsers.map((b) => b.browser_id), ['b'])
})

test('members: a Chrome belongs to the group of every account in it', () => {
  const acc = (handle: string, group: string) => ({ handle, group, platform: 'x', browserId: 'chrome:1' }) as SocialAccount
  assert.deepEqual(membersOf('chrome:1', '', [acc('one', 'A'), acc('two', 'B'), acc('three', '')]).groups, ['A', 'B'])
})

test('search: browser details, tabs and page lines', () => {
  const b = br('a', [], { note: 'Fatura kişisi: Ece', accounts: [{ handle: '@kahve', platform: 'instagram' }], tabs: [{ tab_id: 't', title: 'Fatura', url: 'https://x.com' }] })
  assert.deepEqual(matchBrowser(b, 'fatura').map((m) => m.where), ['browser', 'tab'])
  assert.deepEqual(matchBrowser(b, 'KAHVE instagram').map((m) => m.where), ['browser'])
  assert.deepEqual(matchBrowser(b, 'yok'), [])
  assert.deepEqual(snippets('bir\nToplam fatura 40 TL\nfatura', 'fatura toplam'), ['Toplam fatura 40 TL'])
  assert.ok(snippets(`${'x '.repeat(400)}hedef son`, 'hedef')[0].includes('hedef'))
})

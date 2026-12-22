/** Main, preload ve renderer arasında taşınan veri biçimleri (yalnız tipler, kod yok). */

import type { Graph } from './workflow.ts'
import type { AccountContent, ContentSettings, GenerateInput } from './contents.ts'

/** Share97 hesabı (`GET /api/v1/worker/me`): paket, USD bakiye ve bu cihaz (Worker). */
export type Account = {
  email: string | null
  name: string | null
  /** `free` | `ai4` … */
  plan: string
  /** USD bakiye: kalan, en yakın bitiş (ISO), sitenin marjı. Yalnız yapay zekâda harcanıyor; yayın ücretsiz. */
  balance: { enabled: boolean; marginPercent: number; balanceUsd: number; expiresAt: string | null; unlimited: boolean; canSpend: boolean }
  /** Paketin sınırları; `null` sınırsız. */
  limits: { maxAccounts: number | null; maxWorkflows: number | null }
  worker: { id: string; name: string } | null
  /** Sitede yayındaki duyurular (uygulamanın dilinde ya da dilsiz), en fazla üç. */
  announcements: Announcement[]
}

export type Announcement = { id: string; title: string; body: string; level: 'info' | 'warning' | 'success' | string; href: string | null }

export type AuthState = { status: 'signed-out' } | { status: 'connecting' } | { status: 'signed-in'; account: Account } | { status: 'error'; error: ConnectError }

/** Share97 Connect hataları + yerel hatalar. */
export type ConnectError = 'access_denied' | 'key-limit' | 'invalid-code' | 'state-mismatch' | 'timeout' | 'network'

/* ---------------- Bağlantılar: sosyal medya hesapları, Worker'lar, akışlar ---------------- */

/**
 * Bağlı sosyal medya hesabı. `via`: `api` resmî API (sunucudan yayınlanıyor), `worker` bir cihazdaki
 * oturum. `here`: oturum bu cihazda (`where`: uygulama tarayıcısı ya da Chrome). `group`: kullanıcının
 * verdiği grup adı (yerel).
 */
export type SocialAccount = {
  id: string
  platform: string
  handle: string
  name: string | null
  status: 'connected' | 'expired' | 'error'
  via: 'api' | 'worker'
  here: boolean
  where: 'app' | 'chrome' | null
  /** Hesabın uygulama tarayıcısının görünümü (mobil / masaüstü); Chrome'daki ya da bu cihazda olmayan hesapta `null`. */
  layout: Layout | null
  /** Agent'ın bu hesabı kullandığı tarayıcı (`chrome:<id>` ya da uygulama tarayıcısı). */
  browserId: string | null
  group: string
  /** Hesabı taşıyan cihazın (Worker) adı. */
  worker: string | null
}

type OverviewAccount = { id: string; platform: string; handle: string; status: string; via: string; seenAt: string | null }
/** Akışın zamanlaması (sunucuda tetikleyici düğümünün verisi): haftalık günler (0 = pazar) + saatler ya da her N saatte bir. */
export type Schedule = { mode: 'weekly' | 'interval'; days: number[]; times: string[]; everyHours: number }

/** Hazır akışlar (sunucuda `deviceTemplate`): klasörden paylaşım, yapay zekâ ile paylaşım, yanıt, takip ve boş agent görevi. */
export const FLOW_TEMPLATES = ['post', 'aiPost', 'reply', 'follow', 'task'] as const
export type FlowTemplate = (typeof FLOW_TEMPLATES)[number]
export const isFlowTemplate = (v: unknown): v is FlowTemplate => (FLOW_TEMPLATES as readonly unknown[]).includes(v)

type OverviewFlow = { id: string; name: string; slug: string; active: boolean; workerId: string | null }

/** Sunucudaki akışlar, sıradaki yuvalar, son çalışmalar ve bütün cihazlar (`GET /api/v1/worker/overview`). */
export type Overview = {
  /** Bu cihazın Worker kimliği. */
  me: string
  /**
   * `content`: içerik ayarları (sıra, tekrar; içerik akışın cihazındaki klasörde). `schedule`: zamanlama. `accountIds`: işin yapıldığı hesaplar.
   * `instruction`: agent düğümünün görevi (`null`: akışta agent yok, yalnız paylaşım). `graph`: bu cihazın yürüttüğü tanım.
   */
  workflows: (OverviewFlow & { timezone: string; content: ContentSettings; lastRunAt: string | null; nodes: string[]; schedule: Schedule | null; accountIds: string[]; instruction: string | null; graph: Graph })[]
  upcoming: { at: number; workflowId: string; name: string }[]
  /** `error`: düşen çalışmanın hatası ya da atlananın nedeni. `chatIds`: çalışmanın bu cihazdaki sohbet süreçleri. */
  runs: { id: string; status: 'running' | 'success' | 'failed' | 'skipped'; error: string | null; startedAt: string; workflowId: string; workflow: string; handle: string | null; permalink: string | null; chatIds: string[] }[]
  workers: { id: string; name: string; hint: string; createdAt: string; lastUsedAt: string | null; online: boolean; accounts: OverviewAccount[]; workflows: OverviewFlow[] }[]
  server: { accounts: OverviewAccount[]; workflows: OverviewFlow[] }
  unassigned: OverviewAccount[]
}

export type ConnectionsState = { accounts: SocialAccount[]; overview: Overview | null; error: string | null; syncedAt: number }

/** Başıboş işlerin (sunucudan gelen akış işleri) günlüğü; `chatId`: işin sohbet süreci. */
export type ActivityEntry = { at: number; text: string; tone: 'info' | 'ok' | 'error'; chatId?: string }

/** Başıboş bir görevin (`Agent.task`) sonucu. `expired`: hesabın oturumu düşmüş. */
export type TaskResult = { ok: boolean; summary: string; permalink?: string; data?: string; expired?: boolean }

/* ---------------- Tarayıcılar: her biri tek çerez deposu, altında sekmeler ---------------- */

export type BrowserTab = {
  id: string
  url: string
  title: string
  favicon: string | null
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  /** Agent bu sekmede bir araç çalıştırıyor. */
  agent: boolean
  /** Ses çalıyor / sessize alınmış. */
  audible: boolean
  muted: boolean
  /** Yakınlaştırma (1 = %100). */
  zoom: number
  /** Sekmenin görünümü ve sayfa genişliği; elle ya da agent değiştirebiliyor (bkz. `BrowserSettings.layout`). */
  layout: Layout
  width: number | null
}

/** Tarayıcı başına ayarlar; `null` varsayılan (sistem dili, doğrudan bağlantı, Chrome user agent). */
export type BrowserSettings = {
  /** Sitelere giden dil (Accept-Language) ve yazım denetimi, ör. `tr-TR`. */
  language: string | null
  /** `socks5://host:port`, `http://kullanıcı:şifre@host:port`. */
  proxy: string | null
  userAgent: string | null
  /** Yeni sekmede açılan sayfa. */
  homeUrl: string | null
  /** Yeni sekmelerin görünümü: mobil (dar sayfa + telefon user agent'ı) ya da masaüstü. Varsayılan mobil. */
  layout: Layout
  /** Sayfa genişliği (CSS px); `null`: mobilde telefon genişliği, masaüstünde alanın tamamı. */
  width: number | null
}

/** Sekmenin görünümü (bkz. `BrowserSettings.layout`). */
export type Layout = 'mobile' | 'desktop'

/** Tarayıcı renkleri (şerit, kart, sekme çizgisi); kullanıcı panelden seçiyor. */
export const BROWSER_COLORS = ['#7c5cff', '#22d3ee', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#3b82f6', '#84cc16', '#6b7280']

export type BrowserInfo = {
  id: string
  /**
   * Chrome profili gibi: kapalı tarayıcının çerezleri, girişleri ve sekme adresleri duruyor ama
   * sayfaları yüklü değil (`tabs` boş). Açılınca sekmeleri geri geliyor.
   */
  open: boolean
  /** Kapalıyken saklanan sekme sayısı. */
  savedTabs: number
  /** Etkin (kapalıysa en son etkin) sekmenin adresi: ana sayfadaki kartta. */
  lastUrl: string | null
  /** Gizli tarayıcı: çerezler yalnız bellekte, geçmişe yazılmıyor, uygulama kapanınca siliniyor. */
  incognito: boolean
  settings: BrowserSettings
  name: string
  /** Kullanıcının (ya da agent'ın) bu tarayıcıya eklediği not. */
  note: string
  color: string
  /** Kullanıcının verdiği grup adı (`shared/groups.ts`); boş: grupsuz. */
  group: string
  /** Şeritte ve listelerde görünmez; oturumu, sekmeleri ve akışları çalışmaya devam eder. */
  hidden: boolean
  tabs: BrowserTab[]
  activeTabId: string | null
}

/** `activeId === null`: ana sayfa ya da ayarlar (web görünümü gizli). */
export type BrowsersState = { browsers: BrowserInfo[]; activeId: string | null }

/** Tarayıcı kimliği → etkin sekmesinin canlı önizlemesi (data URL). */
export type Thumbnails = Record<string, string>

export type Bounds = { x: number; y: number; width: number; height: number }

/** Kayıtlı giriş; şifre bu tipte yok (renderer ve agent görmüyor). */
export type SavedLogin = { id: string; browserId: string; origin: string; username: string; ts: number }

export type ExtensionInfo = { id: string; name: string; version: string; path: string; error: string | null }

/* ---------------- Chrome: share97-chrome eklentisiyle bağlanan gerçek Chrome profilleri ---------------- */

export type ChromeTab = { id: number; windowId: number; index: number; title: string; url: string; favicon: string | null; active: boolean; pinned: boolean; audible: boolean; muted: boolean; incognito: boolean; loading: boolean }

export type ChromeWindow = { id: number; focused: boolean; incognito: boolean; tabs: ChromeTab[] }

/** Chrome'da kurulu bir eklenti (chrome.management). `self`: Share97 eklentisinin kendisi. */
export type ChromeExtension = { id: string; name: string; version: string; enabled: boolean; mayDisable: boolean; self: boolean; description: string; optionsUrl: string | null; installType: string }

/**
 * Eklentinin kurulu olduğu bir Chrome profili. `pending`: bağlandı, kullanıcı onayı bekliyor;
 * `offline`: onaylı ama şu an bağlı değil (Chrome kapalı). `agent`: agent bu Chrome'u kullanabilir.
 */
export type ChromeInstance = {
  id: string
  name: string
  status: 'connected' | 'pending' | 'offline'
  agent: boolean
  /** Eklentinin ve Chrome'un sürümü. */
  version: string
  chrome: string
  /** Uygulamanın taşıdığı eklenti sürümünden eski: yeniden yükleniyor. */
  outdated: boolean
  lastSeen: number
  windows: ChromeWindow[]
  extensions: ChromeExtension[]
}

export type ChromeState = {
  port: number
  /** Köprü dinliyor mu; dinleyemiyorsa sebebi (port başka uygulamada). */
  listening: boolean
  error: string | null
  /** Eklenti klasörü (Chrome'da "Paketlenmemiş öğe yükle" ile seçilen). */
  extensionPath: string
  instances: ChromeInstance[]
}

export type Bookmark = { id: string; title: string; url: string; ts: number }

export type Download = { id: string; name: string; path: string; url: string; state: 'progressing' | 'completed' | 'cancelled' | 'interrupted'; received: number; total: number; ts: number }

/** Sayfada bul sonucu (Ctrl+F). */
export type FindResult = { matches: number; active: number }

export type HistoryEntry = { ts: number; browserId: string; browserName: string; url: string; title: string }

/* ---------------- Ayarlar ve modeller ---------------- */

export type Effort = 'off' | 'low' | 'medium' | 'high'

/** Açılıştaki otomatik güncelleme durumu (GitHub sürümleri). */
export type UpdateState = { status: 'idle' | 'checking' | 'downloading' | 'ready' | 'error'; version?: string; percent?: number; error?: string }

export type Settings = {
  chatModel: string | null
  /** Ekran görüntüsü ve görselleri okuyan model (look_at_page, click_by_vision, read_file). */
  visionModel: string | null
  subagentModel: string | null
  imageModel: string | null
  videoModel: string | null
  speechModel: string | null
  effort: Effort
  /**
   * `ask`: para harcatan, yayınlayan, silen ya da hesap ayarını değiştiren eylemde kullanıcıya sor.
   * `auto`: hiçbir şey sorulmaz, her onay kendiliğinden verilir (tam otomasyon; sohbette kayıt kalır).
   */
  approval: 'auto' | 'ask'
  /** Uygulamanın teması; `system` Windows'u izliyor. */
  theme: 'system' | 'light' | 'dark'
  /** Pencere kapatılınca tepside çalışmaya devam et: sunucudan gelen akış işleri sürsün. */
  background: boolean
  /** Bilgisayar açılınca (gizli) başlat. */
  autostart: boolean
  /** MCP sunucusu: dış agent'lar uygulamanın araçlarını `http://127.0.0.1:<mcpPort>/mcp` adresinden, `mcpToken` ile kullanır. */
  mcp: boolean
  mcpPort: number
  mcpToken: string
}

/** Sürekli çalışma (Windows güç ayarları, bkz. `main/power.ts`). */
export type PowerState = { supported: boolean; enabled: boolean; battery: boolean }

export type ModelCategory = 'text' | 'image' | 'video' | 'speech' | 'transcription'

export type ModelInfo = {
  id: string
  name: string
  category: string
  contextLength: number | null
  tools: boolean
  reasoning: boolean
  vision: boolean
  /** Gösterime hazır fiyat ("$3 / $15 · 1M token"). */
  price: string
  /** İlk fiyat satırı: USD ve birim (`image`, `second`, `mchar`, `mtok`...); varsayılan modeli en ucuzdan seçmek için. */
  unitPrice: number | null
  unit: string | null
}

/* ---------------- Sohbet ve agent ---------------- */

export type Todo = { content: string; status: 'pending' | 'in_progress' | 'completed' }

export type Part =
  | { type: 'text'; text: string }
  /** `startedAt`/`ms`: düşünmenin ne kadar sürdüğü (canlıyken arayüz saniye sayıyor). */
  | { type: 'reasoning'; text: string; startedAt?: number; ms?: number }
  /**
   * `writing`: model aracın argümanlarını hâlâ yazıyor (büyük create_report gövdesi gibi); `args`
   * yazılanın sonu, `chars` uzunluğu. `slow`: araç uzun süredir çalışıyor (bekçi işaretliyor).
   */
  | { type: 'tool'; id: string; name: string; args: string; status: 'writing' | 'running' | 'done' | 'error'; result?: string; ms?: number; startedAt?: number; writeMs?: number; chars?: number; slow?: boolean }
  /** Bekçinin ya da bağlantının uyarısı (model yanıt vermiyor, MCP bağlanamadı...). */
  | { type: 'notice'; level: 'info' | 'warn' | 'error'; text: string }
  | { type: 'todos'; items: Todo[] }
  | { type: 'subagent'; id: string; task: string; status: 'running' | 'done' | 'error'; activity: string; steps: number; summary?: string }
  | { type: 'approval'; id: string; text: string; status: 'pending' | 'approved' | 'rejected' }
  | { type: 'file'; path: string; name: string; kind: FileKind }

/** Mesajla birlikte işaretlenen sosyal hesaplar (sohbette rozet olarak görünür). */
export type AccountTag = { platform: string; handle: string }

/** `accounts`: kullanıcının bu mesaj için işaretlediği hesaplar; agent işi o hesapların tarayıcısında yapar. */
export type ChatMessage = { id: string; role: 'user' | 'assistant'; parts: Part[]; error?: string; accounts?: AccountTag[] }

export type Chat = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  model: string | null
  messages: ChatMessage[]
  costUsd: number
  running: boolean
  /** Agent çalışırken gönderilen mesajlar: sıradaki model adımında agent'a veriliyor (iş kesilmiyor). */
  queued: QueuedMessage[]
  /** Sohbette toplanan veri sayısı (`DataItem`; içerikleri ayrı istenir, sohbetle taşınmıyor). */
  dataCount: number
  /** Başıboş görev (sunucudan gelen akış işi): onaylar kendiliğinden veriliyor. */
  task?: boolean
  /** Dış agent'ların (MCP) araç çağrılarının sohbeti: tek tane, yeniden kullanılıyor. */
  mcp?: boolean
  /** Agent'ın bu turda çalıştığı uygulama sekmesi: sohbette düşünme alanının altında canlı önizlemesi. */
  live?: { browserId: string; tabId: string; title: string } | null
}

/** `note`: modele mesajla birlikte giden bağlam (işaretlenen hesaplar ve tarayıcıları). */
export type QueuedMessage = { id: string; text: string; note?: string; accounts?: AccountTag[] }

/**
 * **Sohbet verisi.** Agent'ın bir sohbette topladığı her şey: araç sonuçları (sayfa okumaları,
 * tablolar, dosyalar), Google aramaları ve okunan sayfalar, oluşturulan raporların yapısı.
 * Kalıcı; agent her adımda dizinini görüyor ve LangChain vektör aramasıyla içinde arıyor.
 */
export type DataKind = 'search' | 'page' | 'tool' | 'report' | 'file'
export type DataItem = { id: string; kind: DataKind; title: string; source: string | null; content: string; ts: number }
export type DataSummary = Omit<DataItem, 'content'> & { size: number }

/** `pending`: agent bir onay bekliyor. */
export type ChatSummary = Pick<Chat, 'id' | 'title' | 'updatedAt' | 'running' | 'task'> & { pending: boolean }

/* ---------------- Çalışma klasörü (kullanıcı klasörü/share97-desktop) ---------------- */

export type FileKind = 'image' | 'audio' | 'video' | 'document'

export type FileEntry = { path: string; name: string; size: number; mtime: number; kind: FileKind }

/* ---------------- Preload yüzeyi ---------------- */

/** Renderer'ın işlediği kısayollar; geri kalanları (yenile, yakınlaştır, yazdır...) main doğrudan yapıyor. */
export type Shortcut = 'new-chat' | 'new-tab' | 'close-tab' | 'focus-address' | 'next-tab' | 'prev-tab' | 'new-browser' | 'find' | 'bookmark' | 'history' | 'downloads' | { tab: number }

/** Belgeler\Share97\Yedekler altındaki bir `.share97` dosyası. */
export type BackupEntry = { name: string; size: number; updatedAt: number }

export type Api = {
  auth: {
    state(): Promise<AuthState>
    connect(): Promise<AuthState>
    cancel(): Promise<void>
    signOut(): Promise<AuthState>
    refresh(): Promise<AuthState>
    onChange(cb: (s: AuthState) => void): () => void
  }
  connections: {
    state(): Promise<ConnectionsState>
    /** Sunucudan yeniden okur (hesaplar, akışlar, cihazlar); `force` olmadan son 5 saniyede okunduysa atlar. */
    refresh(force?: boolean): Promise<void>
    /** `chromeId` verilmezse hesaba özel bir uygulama tarayıcısı açılır ve giriş beklenir. */
    add(platform: string, handle: string, chromeId?: string, layout?: Layout): Promise<{ ok: boolean; error?: string }>
    /** Hesabın tarayıcısını mobil ya da masaüstü görünüme alır (açık sekmeleri dahil). */
    setLayout(id: string, layout: Layout): Promise<void>
    cancelAdd(): Promise<void>
    relogin(id: string): Promise<{ ok: boolean; error?: string }>
    remove(id: string): Promise<void>
    open(id: string): Promise<void>
    setGroup(id: string, group: string): Promise<void>
    onChange(cb: (s: ConnectionsState) => void): () => void
  }
  /** Sunucudaki akışlar: web ile aynı kayıt, aynı kurallar. */
  workflows: {
    setActive(id: string, active: boolean): Promise<void>
    /** Akışın Worker hesaplarını yayınlayacak cihaz; `null` hesabın kendi cihazı. */
    setWorker(id: string, workerId: string | null): Promise<void>
    /** Bu cihazda şimdi çalıştırır (iş bitince döner); `error`: hata ya da atlanma nedeni. */
    run(id: string): Promise<{ status: string; error: string | null }>
    /** Agent düğümünün görevi (yanıtla, takip et…): sunucu grafa yazar. */
    setInstruction(id: string, text: string): Promise<void>
    /** İçerik ayarları: paylaşım sırası ve tekrar. */
    setContent(id: string, content: ContentSettings): Promise<void>
    /** Zamanlama ve paylaşılacak hesaplar (en az bir hesap): sunucu grafa yazar, düzenleyici gerekmez. */
    setSchedule(id: string, schedule: Schedule): Promise<void>
    setAccounts(id: string, accountIds: string[]): Promise<void>
    /** Dosya seçme penceresi (görsel/video); dönüş: seçilen dosyaların yolları. */
    pickMedia(): Promise<string[]>
    rename(id: string, name: string): Promise<void>
    /** Akışı sunucudan siler. İçerik hesaplarda durur. */
    remove(id: string): Promise<void>
    /** Bu cihaza atanmış, hesapları dolu, durdurulmuş hazır bir akış (şablondan). */
    createLocal(name: string, template: FlowTemplate): Promise<void>
  }
  /** Bu cihazdaki hesabın içerikleri (`accounts/<ad>/<platform>/contents/1, 2, 3…`); `accountId` hesap kimliği. */
  contents: {
    list(accountId: string): Promise<AccountContent[]>
    /** Yeni içerik klasörü: metin + seçilen dosyalar, durumu `pending`; dönüş: klasör numarası. */
    add(accountId: string, caption: string, files: string[]): Promise<string>
    /** İçeriği yeniden sıraya alır (`pending`). */
    requeue(accountId: string, folder: string): Promise<void>
    /** Hesabın account.txt'i ile yapay zekâ ile yeni içerik klasörleri (metin + isteğe bağlı görsel, `pending`); dönüş: üretilen sayı. */
    generate(accountId: string, input: GenerateInput): Promise<number>
    open(accountId: string): Promise<void>
  }
  activity: {
    list(): Promise<ActivityEntry[]>
    onChange(cb: (list: ActivityEntry[]) => void): () => void
  }
  /** Share97 sitesini (faturalama, akış düzenleyicisi...) bu cihazın oturumuyla ayrı pencerede açar. */
  site: {
    open(path: string): Promise<void>
  }
  /** Hesabın öteki cihazları (Worker): ad ve kaldırma; bu cihaz kaldırılmıyor. */
  workers: {
    rename(id: string, name: string): Promise<void>
    remove(id: string): Promise<void>
  }
  browsers: {
    state(): Promise<BrowsersState>
    create(name?: string, url?: string, incognito?: boolean): Promise<string>
    remove(id: string): Promise<void>
    update(id: string, patch: { name?: string; note?: string; color?: string; hidden?: boolean }): Promise<void>
    /** Gruba koyar (`''`: gruptan çıkarır). Sosyal hesabın tarayıcısında hesabın grubu da değişir. */
    setGroup(id: string, group: string): Promise<void>
    /** Kapatır (çerezler ve sekmeler korunur); gizli tarayıcı kapanınca silinir. */
    close(id: string): Promise<void>
    activate(id: string | null): Promise<void>
    move(id: string, toIndex: number): Promise<void>
    openTab(browserId: string, url?: string): Promise<void>
    closeTab(browserId: string, tabId: string): Promise<void>
    activateTab(browserId: string, tabId: string): Promise<void>
    moveTab(browserId: string, tabId: string, toIndex: number): Promise<void>
    navigate(input: string): Promise<void>
    back(): Promise<void>
    forward(): Promise<void>
    reload(): Promise<void>
    stop(): Promise<void>
    setBounds(b: Bounds): Promise<void>
    /** Sohbetteki canlı önizleme yuvası (agent'ın sekmesi orada çiziliyor); dönüş sayfanın yükseklik/genişlik oranı. */
    previewSlot(tabId: string, b: Bounds | null): Promise<number>
    /** Etkin sekmenin görünümü (mobil / masaüstü) ve sayfa genişliği (`null`: görünümün varsayılanı). */
    setLayout(browserId: string, tabId: string, layout: Layout, width: number | null): Promise<void>
    find(text: string, forward: boolean): Promise<void>
    stopFind(): Promise<void>
    zoom(factor: number | null): Promise<void>
    tabMenu(browserId: string, tabId: string): Promise<void>
    reopenTab(): Promise<void>
    configure(id: string, patch: Partial<BrowserSettings>): Promise<BrowserSettings>
    translate(lang: string): Promise<void>
    testConnection(id: string): Promise<string>
    onFind(cb: (r: FindResult) => void): () => void
    onChange(cb: (s: BrowsersState) => void): () => void
    thumbnails(): Promise<Thumbnails>
    onThumbnails(cb: (t: Thumbnails) => void): () => void
    onShortcut(cb: (s: Shortcut) => void): () => void
  }
  history: {
    list(query: string, browserId: string | null): Promise<HistoryEntry[]>
    page(query: string, browserId: string | null, page: number): Promise<{ items: HistoryEntry[]; total: number; pageSize: number }>
    remove(ts: number, url: string): Promise<void>
    clear(): Promise<void>
    /** Adres çubuğu önerileri: yer imleri + geçmiş, tekilleştirilmiş. */
    suggest(query: string): Promise<{ title: string; url: string; bookmark: boolean }[]>
  }
  bookmarks: {
    list(): Promise<Bookmark[]>
    toggle(url: string, title: string): Promise<void>
    remove(id: string): Promise<void>
    onChange(cb: (b: Bookmark[]) => void): () => void
  }
  downloads: {
    list(): Promise<Download[]>
    open(id: string): Promise<void>
    reveal(id: string): Promise<void>
    cancel(id: string): Promise<void>
    clear(): Promise<void>
    onChange(cb: (d: Download[]) => void): () => void
  }
  power: {
    get(): Promise<PowerState>
    set(on: boolean, battery: boolean): Promise<PowerState>
  }
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
    onChange(cb: (s: Settings) => void): () => void
    /** MCP sunucusu dinliyor mu; dinleyemiyorsa nedeni (port dolu gibi). */
    mcpStatus(): Promise<McpStatus>
    /** MCP araç dökümanını (`http://127.0.0.1:<port>/`) varsayılan tarayıcıda açar. */
    mcpDocs(): Promise<void>
  }
  models: {
    list(category: ModelCategory): Promise<ModelInfo[]>
  }
  agent: {
    chats(): Promise<ChatSummary[]>
    chat(id: string): Promise<Chat | null>
    create(): Promise<string>
    remove(id: string): Promise<void>
    /** `accountIds`: bu mesaj için işaretlenen sosyal hesaplar; agent her birinde kendi tarayıcısında (ya da Chrome'unda) çalışır. */
    send(chatId: string, text: string, accountIds?: string[]): Promise<void>
    /** Durdurur; kuyruktaki (gönderilmemiş) mesajları döndürür. */
    stop(chatId: string): Promise<string[]>
    approve(approvalId: string, ok: boolean): Promise<void>
    rename(chatId: string, title: string): Promise<void>
    /** Başlıkta ya da mesajlarda geçen sohbetler. */
    search(query: string): Promise<ChatSummary[]>
    /** Kuyruktaki mesajı geri al. */
    unqueue(chatId: string, id: string): Promise<void>
    data(chatId: string): Promise<DataSummary[]>
    dataItem(chatId: string, id: string): Promise<DataItem | null>
    /** Sohbete sağ tık > "Sohbet verileri". */
    onShowData(cb: (chatId: string) => void): () => void
    onChat(cb: (c: Chat) => void): () => void
    onChats(cb: (c: ChatSummary[]) => void): () => void
  }
  passwords: {
    list(): Promise<SavedLogin[]>
    /** Etkin sekmenin sitesindeki kayıtlar. */
    forCurrent(): Promise<SavedLogin[]>
    saveCurrent(username: string, password: string): Promise<SavedLogin>
    fillCurrent(id: string): Promise<string>
    remove(id: string): Promise<void>
    onChange(cb: (l: SavedLogin[]) => void): () => void
  }
  extensions: {
    list(): Promise<ExtensionInfo[]>
    add(): Promise<ExtensionInfo | null>
    remove(path: string): Promise<void>
    onChange(cb: (list: ExtensionInfo[]) => void): () => void
  }
  chrome: {
    state(): Promise<ChromeState>
    approve(id: string): Promise<void>
    reject(id: string): Promise<void>
    forget(id: string): Promise<void>
    rename(id: string, name: string): Promise<void>
    setAgent(id: string, on: boolean): Promise<void>
    openTab(id: string, url: string): Promise<void>
    activateTab(id: string, tabId: number): Promise<void>
    closeTab(id: string, tabId: number): Promise<void>
    setExtensionEnabled(id: string, extensionId: string, enabled: boolean): Promise<void>
    uninstallExtension(id: string, extensionId: string): Promise<void>
    extensionOptions(id: string, extensionId: string): Promise<void>
    /** Kurulum: eklenti klasörünü Gezgin'de açar. */
    openFolder(): Promise<void>
    /** Kurulum: Chrome'da chrome://extensions sayfasını açar; Chrome bulunamazsa `false`. */
    openChromeExtensions(): Promise<boolean>
    onChange(cb: (s: ChromeState) => void): () => void
  }
  app: {
    version(): Promise<string>
    update(): Promise<UpdateState>
    installUpdate(): Promise<void>
    onUpdate(cb: (s: UpdateState) => void): () => void
    /** Bildirime tıklandı: o sohbeti aç. */
    onOpenChat(cb: (chatId: string) => void): () => void
  }
  backups: {
    list(): Promise<BackupEntry[]>
    create(): Promise<string>
    /** Var olan yedeği bugünkü ayarlarla günceller. */
    update(name: string): Promise<void>
    /** Önce bugünkü durumu yedekler, sonra geri yükler ve uygulamayı yeniden başlatır. */
    restore(name: string): Promise<void>
    /** Başka yerdeki bir .share97 dosyasını yedek klasörüne kopyalar; iptalde null. */
    importFile(): Promise<string | null>
    reveal(name: string): Promise<void>
    remove(name: string): Promise<void>
    openFolder(): Promise<void>
    folder(): Promise<string>
  }
  files: {
    list(): Promise<FileEntry[]>
    open(path: string): Promise<void>
    reveal(path: string): Promise<void>
    openFolder(): Promise<void>
    /** Bilgisayardan dosya seçip çalışma klasörüne (uploads/) kopyalar. */
    importFiles(): Promise<string[]>
    /** Sürüklenen ya da yapıştırılan dosya: uploads/ altına yazar, çalışma klasöründeki yolunu döndürür. */
    saveUpload(name: string, data: Uint8Array): Promise<string>
    copy(path: string): Promise<void>
    remove(path: string): Promise<void>
    /** `dragstart` içinde çağrılır: dosya sayfaya / Gezgin'e sürüklenir. */
    drag(path: string): void
    onChange(cb: () => void): () => void
  }
}

/**
 * Sohbet modeli olarak **MCP**: sohbete yazılan mesajı uygulamanın kendi (api14) modeli değil, MCP ile bağlı dış agent
 * (Claude Code, Codex...) alır (`chat_wait`), işi uygulamanın araçlarıyla yapar ve cevabı sohbete yazar (`chat_reply`).
 */
export const MCP_MODEL = 'mcp'

/** MCP sunucusunun durumu; `client`: son bağlanan dış agent (adı `initialize`dan) ve son isteğinin zamanı. */
export type McpStatus = { running: boolean; error?: string; client?: { name: string; at: number } }

/** Dış agent'a verilen "sohbete hizmet et" istemi: MCP ekranında, MCP `prompts` listesinde ve bekleme notunda aynı metin. */
export const SERVE_PROMPT = 'Serve the Share97 Desktop chat: call chat_wait in a loop. For each message do what it asks with the share97 tools, then answer with chat_reply. Keep going until I stop you.'

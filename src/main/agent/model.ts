import { ChatOpenAI, OpenAIEmbeddings } from '@langchain/openai'
import { MCP_MODEL } from '../../shared/types.ts'
import { apiKey } from '../auth.ts'
import { AI_BASE, models } from '../gateway.ts'
import { DEFAULT_MODEL, settings } from '../settings.ts'

/** Share97 geçidinin modelleri (LangChain): sohbet ve embedding. */
const EMBED_MODEL = 'openai/text-embedding-3-small'
/** Akışta bu kadar süre hiç bayt gelmezse çağrı düşürülüyor (yeniden deneniyor); sağlayıcı beklerken de canlılık satırı gönderiyor. */
const STREAM_IDLE_MS = 120_000
/** Yanıt başlıkları için üst süre. */
const REQUEST_TIMEOUT_MS = 300_000

/** Geçit (api14) düşünme metnini `reasoning` alanında gönderiyor; LangChain `reasoning_content` okuyor. */
function renameReasoning(o: { choices?: { delta?: { reasoning?: unknown; reasoning_content?: unknown }; message?: { reasoning?: unknown; reasoning_content?: unknown } }[] }) {
  for (const c of o?.choices ?? [])
    for (const m of [c.delta, c.message])
      if (m && typeof m.reasoning === 'string') {
        m.reasoning_content = m.reasoning
        delete m.reasoning
      }
  return o
}

const rewriteLine = (line: string) => {
  if (!line.startsWith('data: ') || line.startsWith('data: [DONE]')) return line
  try {
    return `data: ${JSON.stringify(renameReasoning(JSON.parse(line.slice(6))))}`
  } catch {
    return line
  }
}

async function gatewayFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init)
  const type = res.headers.get('content-type') ?? ''
  if (!res.ok || !res.body) return res
  const headers = new Headers(res.headers)
  headers.delete('content-length')
  headers.delete('content-encoding')
  if (type.includes('text/event-stream')) {
    let buf = ''
    let idle: NodeJS.Timeout | undefined
    // Takılan akış: bekçi yalnız uyarıyordu, iş sonsuza kadar bekliyordu. Hata verince çağrı yeniden deneniyor (`resilient`).
    const arm = (out: TransformStreamDefaultController<string>) => {
      clearTimeout(idle)
      idle = setTimeout(() => {
        try {
          out.error(new Error(`The model sent nothing for ${STREAM_IDLE_MS / 1000} s (stalled stream).`))
        } catch {
          // Akış zaten kapanmış (durduruldu ya da bitti).
        }
      }, STREAM_IDLE_MS)
    }
    const body = res.body
      .pipeThrough(new TextDecoderStream())
      .pipeThrough(
        new TransformStream<string, string>({
          start: arm,
          transform(chunk, out) {
            arm(out)
            buf += chunk
            const lines = buf.split('\n')
            buf = lines.pop() ?? ''
            for (const l of lines) out.enqueue(rewriteLine(l) + '\n')
          },
          flush(out) {
            clearTimeout(idle)
            if (buf) out.enqueue(rewriteLine(buf))
          },
        }),
      )
      .pipeThrough(new TextEncoderStream())
    return new Response(body, { status: res.status, statusText: res.statusText, headers })
  }
  if (type.includes('application/json')) return new Response(JSON.stringify(renameReasoning(await res.json())), { status: res.status, headers })
  return res
}

export async function chatModel(id: string) {
  const info = (await models('text')).find((m) => m.id === id)
  const effort = settings().effort
  return new ChatOpenAI({
    model: id,
    apiKey: apiKey() ?? '',
    streaming: true,
    maxRetries: 3,
    timeout: REQUEST_TIMEOUT_MS,
    configuration: { baseURL: AI_BASE, fetch: gatewayFetch },
    ...(info?.reasoning && effort !== 'off' && { modelKwargs: { reasoning: { effort } } }),
  })
}

export async function defaultModel(): Promise<string> {
  // Sohbet modeli MCP iken (dış agent) uygulamanın kendi işleri (akış görevi, ask_agent) varsayılan modelle çalışır.
  const m = settings().chatModel
  return m && m !== MCP_MODEL ? m : DEFAULT_MODEL
}

/** Embedding modeli (LangChain `OpenAIEmbeddings`, Share97 geçidi). Anahtar her turda güncel. */
export function embeddings() {
  // Zaman aşımı: yanıt gelmezse arama kelime eşleşmesine düşüyor, araç asılı kalmıyor.
  return new OpenAIEmbeddings({ model: EMBED_MODEL, apiKey: apiKey() ?? '', maxRetries: 1, timeout: 20_000, configuration: { baseURL: AI_BASE } })
}

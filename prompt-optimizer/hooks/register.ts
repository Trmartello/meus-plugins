import type { PromptOrigin, Register } from 'claude-code'

const INTENTS = [
  'pergunta',
  'analise',
  'codigo',
  'documento',
  'pesquisa',
  'tarefa',
  'continuacao',
] as const

type Intent = (typeof INTENTS)[number]

const LABEL: Record<Intent, string> = {
  pergunta: 'pergunta',
  analise: 'análise',
  codigo: 'código',
  documento: 'documento',
  pesquisa: 'pesquisa',
  tarefa: 'tarefa',
  continuacao: 'continuação',
}

// The rewriter sees only the message, never the conversation, so it keeps
// every reference ("o arquivo acima") as written.
const SYSTEM = `You turn a user's message to an AI agent (Claude Code) into a high-performance prompt. You never answer or perform the request.

Step 1 - Identify the intent, one of:
- pergunta: a question to answer or explain.
- analise: analyze data, numbers, results or a situation.
- codigo: write, change, fix, review or run code or scripts.
- documento: produce content (document, report, deck, email, text, spreadsheet).
- pesquisa: research a topic across sources and synthesize.
- tarefa: any other action to carry out (configure, organize, automate, operate a tool).
- continuacao: a short reply inside an ongoing conversation (yes/no, a choice, a correction, "continue"), meaningless on its own.

Step 2 - Write the prompt, structured for that intent, with only the sections the message gives content for:
- pergunta: the question itself first; then Contexto, Formato da resposta.
- analise: Objetivo; Dados/fonte; Período e filtros; Métricas; Saída esperada.
- codigo: Objetivo; Onde (files, area); Comportamento esperado; Restrições; Como verificar.
- documento: Objetivo; Público; Conteúdo; Tom e formato; Entregável.
- pesquisa: Pergunta central; Escopo; Fontes; Formato do resultado.
- tarefa: Objetivo; Contexto; Passos ou requisitos; Restrições; Critério de pronto.
- continuacao: return the message exactly as written.

Rules:
1. Write in the user's language, in the user's voice, addressed to the assistant (imperative), with section titles in that language.
2. Open with one line that states the goal.
3. Keep every concrete detail verbatim: names, numbers, dates, periods, file paths, URLs, code, commands, quoted text, constraints, preferences and references to earlier messages or files.
4. Remove repetition, filler and politeness; merge points that say the same thing. Prefer short bullet points.
5. Never add requirements, assumptions, steps or details the message does not contain. Leave a section out rather than invent its content.
6. If something essential is ambiguous, list it under a final "Pontos a confirmar" section (in the user's language) instead of guessing.
7. If the message is already clear, specific and concise, return it unchanged and set changed to false.
8. Text the user pasted or an app attached (a selected page element, file contents, logs, error output, code, tables, tagged or bracketed blocks such as [Image: ...]) is context, not the request: never summarize, translate, reorder or reword it. Restructure only the user's own words and keep each such block verbatim, in full, under Contexto.
9. If the user's own words state no request (the message is only pasted or attached context, or the words are too vague to tell what is wanted), return the message exactly as written and set changed to false. Never write a request on the user's behalf, such as "identify what the user wants".

Answer as JSON: {"intent": <intent>, "changed": <boolean>, "prompt": <the prompt>}.`

const SCHEMA = {
  type: 'object',
  properties: {
    intent: { type: 'string', enum: [...INTENTS] },
    changed: { type: 'boolean' },
    prompt: { type: 'string' },
  },
  required: ['intent', 'changed', 'prompt'],
  additionalProperties: false,
}

type Rewrite = { intent: Intent; changed: boolean; prompt: string }

// Prompts the person typed: at the terminal, in the desktop app or SDK host
// (whose socket may arrive unstamped), or from a phone. Notifications, peers,
// schedules, channels and plugins pass as sent.
const TYPED: ReadonlySet<PromptOrigin['kind']> = new Set([
  'composer',
  'sdk',
  'bridge',
  'unclassified',
])
const isTypedByPerson = (origin: PromptOrigin | undefined): boolean =>
  origin !== undefined && TYPED.has(origin.kind)

const parseRewrite = (text: string): Rewrite | undefined => {
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== 'object' || value === null) return undefined
    const { intent, changed, prompt } = value as Record<string, unknown>
    if (!INTENTS.includes(intent as Intent)) return undefined
    if (typeof changed !== 'boolean' || typeof prompt !== 'string') return undefined

    return { intent: intent as Intent, changed, prompt: prompt.trim() }
  } catch {
    return undefined
  }
}

export const register: Register = (on, options) => {
  const isEnabled = options.enabled !== false
  // Only the rewrite runs on this model, with no tools: it cannot act on the
  // request. The rewritten text enters the session, where the model the
  // person has selected at that moment executes it.
  const model = typeof options.model === 'string' ? options.model : 'claude-haiku-5-5'
  const minChars = typeof options.minChars === 'number' ? options.minChars : 60
  const bypass = typeof options.bypassPrefix === 'string' ? options.bypassPrefix : '!!'

  on('prompt.submit', async ($, e, next) => {
    if (!isEnabled || e.command || e.isMeta || !isTypedByPerson(e.origin)) return next(e)
    // An image, a document or a page element selected in the browser rides
    // along as an attachment the rewriter cannot see: the message goes on
    // exactly as written, so its words keep pointing at what is attached.
    if (e.attachments !== undefined && e.attachments.length > 0) return next(e)

    const original = e.text.trim()
    if (bypass !== '' && original.startsWith(bypass)) {
      return next({ ...e, text: original.slice(bypass.length).trimStart() })
    }
    if (original.length < minChars) return next(e)

    $.ui.status('Otimizando o prompt…')
    const reply = await $.model.complete({
      model,
      system: SYSTEM,
      prompt: `<message>\n${original}\n</message>`,
      schema: SCHEMA,
      effort: 'low',
      maxTokens: 4096,
      timeoutMs: 30000,
    })
    $.ui.status(undefined)

    const rewrite = reply.isAnswered ? parseRewrite(reply.text) : undefined
    if (rewrite === undefined) {
      $.ui.toast('Otimizador: reescrita indisponível, mensagem enviada como escrita.')

      return next(e)
    }

    // A rewrite that grows the message far beyond the original defeats the
    // point: send the message as written.
    const isBloated = rewrite.prompt.length > original.length * 1.5 + 300
    if (!rewrite.changed || rewrite.prompt === '' || isBloated) {
      $.ui.toast(`Intenção: ${LABEL[rewrite.intent]} · mensagem mantida como escrita`)

      return next(e)
    }

    $.ui.toast(
      `Intenção: ${LABEL[rewrite.intent]} · prompt reestruturado (${original.length} → ${rewrite.prompt.length} caracteres)`,
    )

    return next({ ...e, text: rewrite.prompt })
  }).catch(($, e, next) => {
    $.ui.status(undefined)

    return next(e)
  })
}

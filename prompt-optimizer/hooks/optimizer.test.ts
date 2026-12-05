import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const LONG =
  'Oi, tudo bem? Eu queria, se possível, que você analisasse a DRE de junho de 2026 da filial 12, ' +
  'analisasse a DRE de junho da filial 12 e me dissesse por que a margem caiu, por favor.'

const USAGE = {
  input_tokens: 100,
  output_tokens: 50,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
}

const reply = (text: string) => ({ value: { isAnswered: true as const, text, usage: USAGE } })
const answer = (body: unknown) => reply(JSON.stringify(body))

// Stands for the engine beneath the plugin: the UI calls and the prompt's entry.
const engine = (on: On, toasts: string[] = []) => {
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  on('prompt.submit', (_, e) => ({ text: e.text }))
}

// A message typed by the person, as the engine stamps it.
const typed = (text: string) => ({ text, origin: { kind: 'composer' as const }, wait: false })

test('a long message goes on as the rewritten prompt', async ($, on) => {
  const REWRITTEN =
    'Objetivo: explicar a queda de margem na DRE de junho/2026 da filial 12.\n- Saída: causas principais.'
  const toasts: string[] = []
  let sentModel = ''
  on('model.complete', (_, e) => {
    sentModel = e.model

    return answer({ intent: 'analise', changed: true, prompt: REWRITTEN })
  })
  engine(on, toasts)

  const entered = await $.prompt.submit(typed(LONG))

  expect(sentModel).toBe('claude-haiku-5-5')
  expect(entered.text).toBe(REWRITTEN)
  expect(toasts[0]).toContain('Intenção: análise')
})

test('the bypass prefix sends the message as written', async ($, on) => {
  let isCalled = false
  on('model.complete', () => {
    isCalled = true

    return answer({ intent: 'tarefa', changed: true, prompt: 'x' })
  })
  engine(on)

  const entered = await $.prompt.submit(typed(`!! ${LONG}`))

  expect(isCalled).toBe(false)
  expect(entered.text).toBe(LONG)
})

test('a short message is not rewritten', async ($, on) => {
  let isCalled = false
  on('model.complete', () => {
    isCalled = true

    return answer({ intent: 'continuacao', changed: false, prompt: 'sim' })
  })
  engine(on)

  const entered = await $.prompt.submit(typed('sim, pode seguir'))

  expect(isCalled).toBe(false)
  expect(entered.text).toBe('sim, pode seguir')
})

test('a message not typed by the person is not rewritten', async ($, on) => {
  let isCalled = false
  on('model.complete', () => {
    isCalled = true

    return answer({ intent: 'tarefa', changed: true, prompt: 'x' })
  })
  engine(on)

  const entered = await $.prompt.submit({
    text: LONG,
    origin: { kind: 'task-notification' },
    wait: false,
  })

  expect(isCalled).toBe(false)
  expect(entered.text).toBe(LONG)
})

test('a message with an attachment is not rewritten', async ($, on) => {
  let isCalled = false
  on('model.complete', () => {
    isCalled = true

    return answer({ intent: 'tarefa', changed: true, prompt: 'Identifique o que o usuário quer.' })
  })
  engine(on)

  const entered = await $.prompt.submit({
    ...typed(LONG),
    attachments: [{ type: 'image', mediaType: 'image/png' }],
  })

  expect(isCalled).toBe(false)
  expect(entered.text).toBe(LONG)
})

test('the rewriter is told to keep pasted context and to leave a message with no request alone', async ($, on) => {
  let system = ''
  on('model.complete', (_, e) => {
    system = typeof e.system === 'string' ? e.system : ''

    return answer({ intent: 'tarefa', changed: false, prompt: LONG })
  })
  engine(on)

  const entered = await $.prompt.submit(typed(LONG))

  expect(system).toContain('selected page element')
  expect(system).toContain('state no request')
  expect(entered.text).toBe(LONG)
})

test('a bloated rewrite keeps the original', async ($, on) => {
  on('model.complete', () => answer({ intent: 'analise', changed: true, prompt: 'x'.repeat(2000) }))
  engine(on)

  const entered = await $.prompt.submit(typed(LONG))

  expect(entered.text).toBe(LONG)
})

test('an unusable reply keeps the original', async ($, on) => {
  const toasts: string[] = []
  on('model.complete', () => reply('not json'))
  engine(on, toasts)

  const entered = await $.prompt.submit(typed(LONG))

  expect(entered.text).toBe(LONG)
  expect(toasts[0]).toContain('reescrita indisponível')
})

test('the configured model does the rewrite', { options: { model: 'claude-sonnet-5-5' } }, async ($, on) => {
  let sentModel = ''
  on('model.complete', (_, e) => {
    sentModel = e.model

    return answer({ intent: 'pergunta', changed: false, prompt: LONG })
  })
  engine(on)

  await $.prompt.submit(typed(LONG))

  expect(sentModel).toBe('claude-sonnet-5-5')
})

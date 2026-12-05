# prompt-optimizer

Antes de cada mensagem sua ser executada, o plugin:

1. identifica a intenção (pergunta, análise, código, documento, pesquisa, tarefa ou continuação);
2. reescreve a mensagem como um prompt claro e específico, sem redundâncias, estruturado para essa intenção;
3. entrega o prompt reescrito ao modelo selecionado na sessão, que o executa.

A reescrita usa o Haiku 5.5 (`claude-haiku-5-5`), sem ferramentas: ele só devolve o texto e não executa o pedido. A execução fica sempre com o modelo selecionado na sessão naquele momento.

## Quando a mensagem segue como foi escrita

- Comece a mensagem com `!!` (o prefixo é removido).
- A mensagem tem menos de 60 caracteres ("sim", "pode seguir").
- É um comando `/` ou não foi digitada por você (notificações, outras sessões, agendamentos).
- Leva anexo: imagem, documento ou elemento selecionado no navegador.
- Só traz conteúdo colado ou anexado, sem um pedido seu escrito.
- A reescrita falhou, ou ficaria muito maior que o original.

Conteúdo colado (código, logs, tabelas, elementos de página) é mantido literalmente; só as suas palavras são reestruturadas.

Um aviso mostra a intenção identificada e o tamanho antes → depois.

## Instalação

```
/plugin install prompt-optimizer --marketplace Trmartello/meus-plugins
```

No app Claude (desktop): **+** → **Plugins** → **Add marketplace** com `Trmartello/meus-plugins` → **Add plugin**.

## Configurações

`enabled`, `model` (`claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`; só para a reescrita), `minChars` e `bypassPrefix`, em `pluginConfigs` do settings.json ou no menu de configuração.

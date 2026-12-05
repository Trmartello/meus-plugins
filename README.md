# meus-plugins

Plugins do Claude Code.

## prompt-optimizer

Antes de cada mensagem ser executada, o plugin identifica a intenção (pergunta, análise, código, documento, pesquisa, tarefa ou continuação) e usa o Haiku 5.5 para reescrever a mensagem como um prompt claro e específico, sem redundâncias. O prompt reescrito é executado pelo modelo selecionado na sessão. Detalhes em [prompt-optimizer/README.md](prompt-optimizer/README.md).

### Instalação

**No app Claude (desktop):** clique em **+** ao lado da caixa de mensagem → **Plugins** → **Add marketplace**, informe `Trmartello/meus-plugins` e depois clique em **Add plugin** no **prompt-optimizer**.

**No terminal, dentro do Claude Code:**

```
/plugin install prompt-optimizer --marketplace Trmartello/meus-plugins
```

Responda `y` para adicionar o marketplace e escolha o escopo do usuário (o primeiro da lista).

**Num shell:**

```
claude plugin install prompt-optimizer --marketplace Trmartello/meus-plugins
```

Depois de instalado, o plugin vale em todas as sessões novas. Para enviar uma mensagem sem reescrita, comece com `!!`.

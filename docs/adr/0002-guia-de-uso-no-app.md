# ADR-0002: Guia de uso dentro do app

- **Status:** Aceito
- **Data:** 2026-12-02
- **Decisores:** dono do produto/repositório
- **Relacionados:** ADR-0028 do budgetplus.api (beta fechado)

## Contexto

O beta fechado vai receber pessoas que nunca viram o app, sem ninguém do lado para explicar. O app tem 12 abas e
uma ordem que importa: sem conta não há lançamento, sem saldo informado a Previsão fica incompleta, sem cartão a
compra não cai na fatura. Até aqui só havia textos soltos em algumas telas.

## Decisão

1. **Ajuda em cada tela** ("Como usar esta tela"): para que serve, por onde começar e uma dica. Abre sozinha na
   primeira visita da aba; depois do "Entendi" fica recolhida num link. Os textos ficam todos em
   `src/onboarding/helpContent.ts`.
2. **Primeiros passos no Resumo:** seis passos na ordem que faz o resto funcionar (conta, saldo, cartão, primeiro
   gasto, recorrências, orçamento). Cada passo se marca sozinho pelo que já existe nos dados, não por clique; os
   opcionais podem ser pulados. O botão "Ir" abre a tela do passo, com a ajuda dela aberta.
3. **Botão Ajuda na barra:** reabre a ajuda da tela; no Resumo, traz de volta os primeiros passos ocultados.
4. **O que já foi visto fica no navegador** (`localStorage`, por usuário): sem mudança na API. Trocar de navegador
   mostra o guia de novo, o que é aceitável para ajuda.
5. **Sem biblioteca de tour** (setas e balões por cima da tela): o guia é parte da página, funciona no celular e no
   leitor de tela, e não quebra quando a tela muda.

## Consequências

- **Positivas:** a pessoa aprende usando, na tela onde está; o progresso reflete o que ela fez de verdade; nenhum
  serviço novo.
- **Negativas:** os textos precisam acompanhar as telas (um lugar só para revisar); o Resumo faz cinco leituras a
  mais enquanto os primeiros passos estão visíveis.

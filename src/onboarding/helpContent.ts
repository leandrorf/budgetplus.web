// GUIA (ADR-0002): o texto de ajuda de cada tela, num lugar só. Escrito para quem nunca usou o app: o que a tela
// faz, por onde começar e o que costuma confundir.

export type HelpTab =
  | 'summary'
  | 'forecast'
  | 'budgets'
  | 'goals'
  | 'accounts'
  | 'cards'
  | 'transactions'
  | 'recurrences'
  | 'import'
  | 'categories'
  | 'accounting'
  | 'tax';

export interface PageHelpContent {
  /** Uma frase: para que serve a tela. */
  intro: string;
  /** Por onde começar, na ordem. */
  steps: string[];
  /** O que costuma confundir (opcional). */
  tip?: string;
}

export const HELP: Record<HelpTab, PageHelpContent> = {
  summary: {
    intro: 'O retrato do mês: quanto entrou, quanto saiu e para onde foi o dinheiro, separado em pessoal (PF) e empresa (PJ).',
    steps: [
      'Escolha o período (De e Até) no topo e clique em Aplicar.',
      'Veja os totais por categoria (com as subcategorias embaixo), por escopo e por meio de pagamento.',
      'Com pessoas cadastradas em "para quem", filtre o Resumo por pessoa e veja quanto foi para cada uma.',
      'Um lançamento novo aparece aqui alguns segundos depois de salvo; se não aparecer, clique em Aplicar de novo.',
    ],
    tip: 'Recorrências ainda não lançadas não contam aqui: elas aparecem na Previsão.',
  },
  forecast: {
    intro: 'Quanto deve sobrar (ou faltar) nos próximos meses, somando o que já foi lançado, as recorrências e as faturas dos cartões.',
    steps: [
      'Informe o saldo de hoje de cada conta na aba Contas: sem ele, a conta fica fora do saldo projetado.',
      'Cadastre salário, aluguel e assinaturas em Recorrências para que entrem na projeção.',
      'Compras no cartão entram no mês em que a fatura vence, não no dia da compra.',
    ],
  },
  transactions: {
    intro: 'Onde você registra cada gasto, receita ou transferência entre suas contas.',
    steps: [
      'Escolha a conta, o tipo (gasto, receita ou transferência) e o meio de pagamento (Pix, cartão de crédito…).',
      'Dê uma descrição e uma categoria (ex.: Alimentação, Transporte). O app sugere as do cadastro; um nome novo entra no cadastro ao salvar.',
      'Se quiser detalhar, escolha uma subcategoria (ex.: Alimentação › Mercado) e para quem foi o gasto. Os dois são opcionais.',
      'No cartão, informe o número de parcelas: o valor é o total da compra e cada parcela cai numa fatura.',
      'Na lista, "repetir" transforma um lançamento numa recorrência (salário, aluguel…).',
    ],
    tip: 'Se um orçamento estiver perto do limite, o app avisa antes de salvar, mas não impede o lançamento.',
  },
  recurrences: {
    intro: 'O que se repete todo mês ou todo ano: salário, aluguel, assinaturas, mensalidades.',
    steps: [
      'Cadastre a regra com valor, conta, categoria (e, se quiser, subcategoria e para quem) e a data da primeira vez.',
      'A cada mês, lance a ocorrência (vira um lançamento de verdade) ou pule, se não aconteceu.',
      'Para um reajuste, mude o valor a partir de um mês: os meses anteriores ficam como estavam.',
    ],
    tip: 'Até serem lançadas, as ocorrências só aparecem na Previsão, não no Resumo nem nos orçamentos.',
  },
  import: {
    intro: 'Traz de uma vez os lançamentos do extrato da conta ou da fatura do cartão que o banco entrega.',
    steps: [
      'Baixe no site do banco o arquivo OFX (ou CSV) e envie aqui, escolhendo a conta ou o cartão.',
      'Confira cada linha antes de incluir: categoria, linhas repetidas, pagamentos de fatura e transferências.',
      'Se algo saiu errado, dá para desfazer a importação inteira.',
    ],
    tip: 'As regras da aba Categorias preenchem a categoria sozinhas: vale criá-las antes da primeira importação.',
  },
  categories: {
    intro: 'Organiza as categorias que você usa e cria regras para categorizar sozinho.',
    steps: [
      'No Cadastro de categorias, crie categorias e subcategorias (ex.: Alimentação › Mercado). Arquive as que não usa mais.',
      'Em Para quem, cadastre as pessoas (você, filhos, a empresa…) para escolher no lançamento.',
      'Crie uma regra: "a descrição contém UBER" → categoria Transporte.',
      'As regras valem na importação e no lançamento manual com a categoria vazia.',
      'Renomeie uma categoria para corrigir todos os lançamentos e orçamentos dela de uma vez.',
    ],
  },
  budgets: {
    intro: 'Um limite mensal de gasto por categoria, separado para PF e PJ.',
    steps: [
      'Escolha a categoria, o escopo e o valor por mês.',
      'Acompanhe no mês quanto já foi usado: a barra fica amarela em Atenção e vermelha quando estoura.',
      'Mudar o valor vale a partir do mês escolhido; os meses anteriores ficam como estavam.',
    ],
    tip: 'A categoria do orçamento precisa ser a mesma dos lançamentos (maiúsculas e acentos não importam).',
  },
  goals: {
    intro: 'A meta do mês (quanto guardar ou um teto de gastos) e os objetivos para juntar dinheiro (viagem, reserva…).',
    steps: [
      'Defina a meta mensal de PF ou de PJ: o app compara com o resultado da Previsão do mês.',
      'Crie um objetivo com o valor e a data alvo.',
      'Registre o que guardou para ele, ou ligue o objetivo a uma conta para usar o saldo dela.',
    ],
    tip: 'O que você registra num objetivo não é lançamento: não aparece no Resumo nem nos orçamentos.',
  },
  accounts: {
    intro: 'Suas contas: a conta corrente, a poupança, a conta da empresa. Tudo no app pertence a uma conta.',
    steps: [
      'Crie uma conta com um nome e o escopo: Pessoal (PF) ou Empresa (PJ, com CNPJ opcional).',
      'Informe o saldo dela hoje (ou numa data passada): a partir dele o app calcula o saldo do dia e a Previsão.',
      'Depois, cadastre os cartões em Cartões e comece os lançamentos.',
    ],
  },
  cards: {
    intro: 'Os cartões de crédito e as faturas de cada um.',
    steps: [
      'Cadastre o cartão ligado a uma conta, com limite, dia de fechamento e dia de vencimento.',
      'Compras no cartão (lançadas ou importadas) caem na fatura certa pelo dia da compra.',
      'Abra a fatura para conferir com o total do banco e registrar o pagamento.',
    ],
    tip: 'Pagar a fatura não é um gasto novo: o gasto já foi contado em cada compra.',
  },
  accounting: {
    intro: 'Gera para o contador um arquivo com os lançamentos das contas da empresa (PJ).',
    steps: [
      'Escolha o mês e a conta PJ e confira a prévia.',
      'Se o contador pedir, associe as categorias às contas do plano de contas.',
      'Baixe o ZIP: são planilhas que abrem no Excel.',
    ],
    tip: 'Só aparece com uma conta PJ cadastrada em Contas.',
  },
  tax: {
    intro: 'Ajuda a preencher a declaração do Imposto de Renda (PF) com o que foi lançado no ano.',
    steps: [
      'Escolha o ano-base (vem o ano passado).',
      'Associe cada categoria a um tipo da declaração: pagamento dedutível, rendimento tributável, isento…',
      'Confira a prévia por seção e baixe os arquivos.',
    ],
    tip: 'O app não envia nada à Receita: ele organiza os números para você copiar no programa do IR.',
  },
};

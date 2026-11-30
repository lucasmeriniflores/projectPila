import { AppData, MonthData } from '../types/finance';
import { BadgeDefinition, UnlockedBadgeState, UserProfile } from '../types/profile';
import { calculateMonthSummary, MONTH_NAMES } from './finance';

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'income_tier',
    title: 'Patrimônio & Renda Mensal',
    subtitle: 'Evolua sua renda mensal para desbloquear novos patamares de riqueza.',
    categoryLabel: 'Renda',
    tiers: [
      {
        tier: 1,
        name: 'Primeiro Tostão',
        shortLabel: 'Nível I',
        description: 'Alcançou até R$ 1.000 em renda no mês. O ponto de partida de todo império.',
        requirementLabel: 'R$ 0 - R$ 1.000',
        iconName: 'Coins',
        themeColor: 'amber',
        accentGlow: 'from-amber-600/30 to-amber-900/10',
        bgGradient: 'bg-gradient-to-br from-amber-50 via-white to-amber-100/70 dark:from-amber-950/40 dark:via-zinc-900 dark:to-amber-900/20',
        borderColor: 'border-amber-300 dark:border-amber-600/50',
      },
      {
        tier: 2,
        name: 'Bolsa de Bronze',
        shortLabel: 'Nível II',
        description: 'Alcançou entre R$ 1.000 e R$ 3.000 no mês. A engrenagem financeira começou a girar.',
        requirementLabel: 'R$ 1.000 - R$ 3.000',
        iconName: 'Shield',
        themeColor: 'orange',
        accentGlow: 'from-orange-600/35 to-orange-900/15',
        bgGradient: 'bg-gradient-to-br from-orange-50 via-white to-orange-100/80 dark:from-orange-950/45 dark:via-zinc-900 dark:to-orange-900/25',
        borderColor: 'border-orange-300 dark:border-orange-500/60',
      },
      {
        tier: 3,
        name: 'Fluxo Prateado',
        shortLabel: 'Nível III',
        description: 'Alcançou entre R$ 3.000 e R$ 5.000 no mês. Estabilidade e visão clara de crescimento.',
        requirementLabel: 'R$ 3.000 - R$ 5.000',
        iconName: 'TrendingUp',
        themeColor: 'slate',
        accentGlow: 'from-slate-400/35 to-cyan-500/15',
        bgGradient: 'bg-gradient-to-br from-slate-100 via-white to-cyan-50 dark:from-slate-900 dark:via-zinc-900 dark:to-cyan-950/30',
        borderColor: 'border-slate-300 dark:border-slate-300/60',
      },
      {
        tier: 4,
        name: 'Cofre Dourado',
        shortLabel: 'Nível IV',
        description: 'Alcançou entre R$ 5.000 e R$ 10.000 no mês. Alta renda e autoridade financeira consolidada.',
        requirementLabel: 'R$ 5.000 - R$ 10.000',
        iconName: 'Vault',
        themeColor: 'yellow',
        accentGlow: 'from-yellow-500/40 to-amber-500/20',
        bgGradient: 'bg-gradient-to-br from-yellow-50 via-white to-amber-100/80 dark:from-yellow-950/50 dark:via-zinc-900 dark:to-amber-900/30',
        borderColor: 'border-yellow-400 dark:border-yellow-400/70',
      },
      {
        tier: 5,
        name: 'Magnata Platinum',
        shortLabel: 'Nível V',
        description: 'Superou a barreira dos 5 dígitos (R$ 10.000+ no mês). Pertence ao clube seleto de alta renda.',
        requirementLabel: 'R$ 10.000+',
        iconName: 'Gem',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/40 to-blue-600/20',
        bgGradient: 'bg-gradient-to-br from-cyan-50 via-white to-blue-100/80 dark:from-cyan-950/50 dark:via-zinc-900 dark:to-blue-950/40',
        borderColor: 'border-cyan-400 dark:border-cyan-400/70',
      },
      {
        tier: 6,
        name: 'Midas Moderno',
        shortLabel: 'Nível VI',
        description: 'Alcançou 6 dígitos de renda (R$ 100.000+ no mês). Tudo que toca se transforma em capital.',
        requirementLabel: 'R$ 100.000+',
        iconName: 'Crown',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/50 to-pink-500/25',
        bgGradient: 'bg-gradient-to-br from-purple-50 via-white to-pink-100/80 dark:from-purple-950/60 dark:via-zinc-900 dark:to-pink-950/40',
        borderColor: 'border-purple-400 dark:border-purple-400/80',
      },
      {
        tier: 7,
        name: 'Titã Pila',
        shortLabel: 'Nível VII',
        description: 'Atingiu a marca mítica de R$ 1.000.000+ no mês. Riqueza cósmica inabalável.',
        requirementLabel: 'R$ 1.000.000+',
        iconName: 'Flame',
        themeColor: 'rainbow',
        accentGlow: 'from-white/50 via-cyan-400/30 to-purple-500/40',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-purple-100/80 dark:from-white/10 dark:via-zinc-900 dark:to-purple-950/60',
        borderColor: 'border-zinc-400 dark:border-white/50 shadow-[0_0_20px_rgba(24,24,27,0.12)] dark:shadow-[0_0_20px_rgba(255,255,255,0.22)]',
      },
    ],
  },
  {
    id: 'income_entries',
    title: 'Frequência de Entradas',
    subtitle: 'Diversifique as fontes e o volume de depósitos ao longo de 30 dias.',
    categoryLabel: 'Entradas',
    tiers: [
      {
        tier: 1,
        name: "Pingo D'Água",
        shortLabel: 'Nível I',
        description: 'Registrou de 1 a 3 entradas de dinheiro em um único mês.',
        requirementLabel: '1 a 3 entradas',
        iconName: 'Droplet',
        themeColor: 'blue',
        accentGlow: 'from-blue-600/30 to-blue-900/10',
        bgGradient: 'bg-gradient-to-br from-blue-50 via-white to-blue-100/70 dark:from-blue-950/40 dark:via-zinc-900 dark:to-blue-900/20',
        borderColor: 'border-blue-300 dark:border-blue-500/50',
      },
      {
        tier: 2,
        name: 'Ribeirão Próspero',
        shortLabel: 'Nível II',
        description: 'Registrou de 3 a 5 entradas no mês. A corrente começou a se formar.',
        requirementLabel: '3 a 5 entradas',
        iconName: 'Waves',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-600/35 to-blue-900/15',
        bgGradient: 'bg-gradient-to-br from-cyan-50 via-white to-blue-100/70 dark:from-cyan-950/45 dark:via-zinc-900 dark:to-blue-900/25',
        borderColor: 'border-cyan-300 dark:border-cyan-500/60',
      },
      {
        tier: 3,
        name: 'Correnteza Forte',
        shortLabel: 'Nível III',
        description: 'Registrou de 5 a 10 entradas no mês. Fluxo ativo constante.',
        requirementLabel: '5 a 10 entradas',
        iconName: 'Zap',
        themeColor: 'slate',
        accentGlow: 'from-zinc-500/35 to-slate-600/20',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-slate-100 dark:from-white/[0.08] dark:via-zinc-900 dark:to-slate-900/50',
        borderColor: 'border-zinc-300 dark:border-white/30',
      },
      {
        tier: 4,
        name: 'Chuva de Pix',
        shortLabel: 'Nível IV',
        description: 'Registrou 10 ou mais entradas no mês. Notificação de dinheiro novo dia sim, dia não.',
        requirementLabel: '10+ entradas',
        iconName: 'CloudLightning',
        themeColor: 'teal',
        accentGlow: 'from-teal-400/45 to-cyan-600/25',
        bgGradient: 'bg-gradient-to-br from-teal-50 via-white to-cyan-100/80 dark:from-teal-950/50 dark:via-zinc-900 dark:to-cyan-950/40',
        borderColor: 'border-teal-400 dark:border-teal-300/70',
      },
      {
        tier: 5,
        name: 'Máquina de Fluxo',
        shortLabel: 'Nível V',
        description: 'Registrou 30 ou mais entradas no mês. Média de ao menos um Pix caindo todo santo dia.',
        requirementLabel: '30+ entradas',
        iconName: 'Repeat',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/50 to-purple-600/25',
        bgGradient: 'bg-gradient-to-br from-indigo-50 via-white to-purple-100/80 dark:from-indigo-950/60 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-indigo-400 dark:border-indigo-400/80',
      },
      {
        tier: 6,
        name: 'Impressora de Cédulas',
        shortLabel: 'Nível VI',
        description: 'Registrou 50 ou mais entradas no mês. Volume incessante de transações positivas.',
        requirementLabel: '50+ entradas',
        iconName: 'Printer',
        themeColor: 'fuchsia',
        accentGlow: 'from-fuchsia-500/55 to-pink-600/30',
        bgGradient: 'bg-gradient-to-br from-fuchsia-50 via-white to-pink-100/80 dark:from-fuchsia-950/60 dark:via-zinc-900 dark:to-pink-950/40',
        borderColor: 'border-fuchsia-400 dark:border-fuchsia-400/80',
      },
      {
        tier: 7,
        name: 'Tsunami Financeiro',
        shortLabel: 'Nível VII',
        description: 'Registrou 100 ou mais entradas no mês. Uma tempestade torrencial de faturamento!',
        requirementLabel: '100+ entradas',
        iconName: 'Tornado',
        themeColor: 'rainbow',
        accentGlow: 'from-cyan-400/40 via-white/30 to-indigo-500/40',
        bgGradient: 'bg-gradient-to-br from-cyan-50 via-white to-indigo-100/80 dark:from-cyan-950/60 dark:via-zinc-900 dark:to-indigo-950/60',
        borderColor: 'border-cyan-400 dark:border-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.2)] dark:shadow-[0_0_20px_rgba(34,211,238,0.35)]',
      },
    ],
  },
  {
    id: 'spent_amount',
    title: 'Poder de Giro & Consumo',
    subtitle: 'Níveis de giro de capital e movimentação de despesas mensais.',
    categoryLabel: 'Gastos',
    tiers: [
      {
        tier: 1,
        name: 'Monge Minimalista',
        shortLabel: 'Nível I',
        description: 'Gastou até R$ 500 no mês. Autocontrole monástico sobre cada centavo.',
        requirementLabel: 'R$ 0 - R$ 500',
        iconName: 'Feather',
        themeColor: 'zinc',
        accentGlow: 'from-zinc-400/30 to-zinc-800/15',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-zinc-200/70 dark:from-white/[0.08] dark:via-zinc-900 dark:to-zinc-900/40',
        borderColor: 'border-zinc-300 dark:border-white/25',
      },
      {
        tier: 2,
        name: 'Pé no Freio',
        shortLabel: 'Nível II',
        description: 'Gastou entre R$ 500 e R$ 1.000 no mês. Despesas contidas com rédeas curtas.',
        requirementLabel: 'R$ 500 - R$ 1.000',
        iconName: 'Compass',
        themeColor: 'amber',
        accentGlow: 'from-amber-600/35 to-zinc-800',
        bgGradient: 'bg-gradient-to-br from-amber-50 via-white to-zinc-100 dark:from-amber-950/45 dark:via-zinc-900 dark:to-zinc-900',
        borderColor: 'border-amber-300 dark:border-amber-500/60',
      },
      {
        tier: 3,
        name: 'Giro Consciente',
        shortLabel: 'Nível III',
        description: 'Gastou entre R$ 1.000 e R$ 3.000 no mês. Equilíbrio entre necessidades e qualidade de vida.',
        requirementLabel: 'R$ 1.000 - R$ 3.000',
        iconName: 'Scale',
        themeColor: 'sky',
        accentGlow: 'from-sky-500/40 to-blue-700/20',
        bgGradient: 'bg-gradient-to-br from-sky-50 via-white to-blue-100/70 dark:from-sky-950/50 dark:via-zinc-900 dark:to-blue-950/30',
        borderColor: 'border-sky-300 dark:border-sky-400/65',
      },
      {
        tier: 4,
        name: 'Motor Ativo',
        shortLabel: 'Nível IV',
        description: 'Gastou entre R$ 3.000 e R$ 5.000 no mês. Movimentando a economia a pleno vapor.',
        requirementLabel: 'R$ 3.000 - R$ 5.000',
        iconName: 'Activity',
        themeColor: 'violet',
        accentGlow: 'from-violet-500/40 to-purple-600/20',
        bgGradient: 'bg-gradient-to-br from-violet-50 via-white to-purple-100/80 dark:from-violet-950/50 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-violet-400 dark:border-violet-400/70',
      },
      {
        tier: 5,
        name: 'Black Card',
        shortLabel: 'Nível V',
        description: 'Gastou entre R$ 5.000 e R$ 10.000 no mês. Cartão preto de alto calibre.',
        requirementLabel: 'R$ 5.000 - R$ 10.000',
        iconName: 'CreditCard',
        themeColor: 'zinc',
        accentGlow: 'from-zinc-400/40 to-zinc-700/25',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-zinc-200 dark:from-zinc-800 dark:via-zinc-900 dark:to-black',
        borderColor: 'border-zinc-400 dark:border-zinc-300 shadow-[0_0_15px_rgba(0,0,0,0.08)] dark:shadow-[0_0_15px_rgba(255,255,255,0.15)]',
      },
      {
        tier: 6,
        name: 'Baleia do Mercado',
        shortLabel: 'Nível VI',
        description: 'Gastou mais de R$ 10.000 no mês. Poder de compra digno de investidor institucional.',
        requirementLabel: 'R$ 10.000+',
        iconName: 'Anchor',
        themeColor: 'rose',
        accentGlow: 'from-rose-500/45 to-orange-500/20',
        bgGradient: 'bg-gradient-to-br from-rose-50 via-white to-orange-100/80 dark:from-rose-950/60 dark:via-zinc-900 dark:to-orange-950/40',
        borderColor: 'border-rose-400 dark:border-rose-400/80',
      },
      {
        tier: 7,
        name: 'Ostentação Sem Limites',
        shortLabel: 'Nível VII',
        description: 'Gastou mais de R$ 100.000 no mês. Giro astronômico de recursos sem restrições.',
        requirementLabel: 'R$ 100.000+',
        iconName: 'Rocket',
        themeColor: 'rainbow',
        accentGlow: 'from-rose-500/45 via-purple-500/35 to-amber-500/40',
        bgGradient: 'bg-gradient-to-br from-rose-50 via-white to-amber-100/80 dark:from-rose-950/60 dark:via-zinc-900 dark:to-amber-950/60',
        borderColor: 'border-rose-400 dark:border-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.2)] dark:shadow-[0_0_20px_rgba(244,63,94,0.35)]',
      },
    ],
  },
  {
    id: 'active_days',
    title: 'Constância de Registro',
    subtitle: 'Medido por quantos dias distintos tiveram despesas registradas em um mês.',
    categoryLabel: 'Constância',
    tiers: [
      {
        tier: 1,
        name: 'Invisível ao Bolso',
        shortLabel: 'Nível I',
        description: 'Gastou em apenas 0 a 2 dias no mês. Controle cirúrgico de gastos pontuais.',
        requirementLabel: '0 a 2 dias',
        iconName: 'EyeOff',
        themeColor: 'teal',
        accentGlow: 'from-teal-600/30 to-teal-900/10',
        bgGradient: 'bg-gradient-to-br from-teal-50 via-white to-teal-100/70 dark:from-teal-950/40 dark:via-zinc-900 dark:to-teal-900/20',
        borderColor: 'border-teal-300 dark:border-teal-500/50',
      },
      {
        tier: 2,
        name: 'Pé no Chão',
        shortLabel: 'Nível II',
        description: 'Gastou em 3 a 5 dias no mês. Consumo sob controle absoluto.',
        requirementLabel: '3 a 5 dias',
        iconName: 'Footprints',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-600/35 to-teal-900/15',
        bgGradient: 'bg-gradient-to-br from-cyan-50 via-white to-teal-100/70 dark:from-cyan-950/45 dark:via-zinc-900 dark:to-teal-900/25',
        borderColor: 'border-cyan-300 dark:border-cyan-500/60',
      },
      {
        tier: 3,
        name: 'Comprador Esporádico',
        shortLabel: 'Nível III',
        description: 'Gastou em 6 a 10 dias diferentes no mês.',
        requirementLabel: '6 a 10 dias',
        iconName: 'CalendarCheck',
        themeColor: 'blue',
        accentGlow: 'from-blue-600/35 to-blue-900/15',
        bgGradient: 'bg-gradient-to-br from-blue-50 via-white to-blue-100/70 dark:from-blue-950/45 dark:via-zinc-900 dark:to-blue-900/25',
        borderColor: 'border-blue-300 dark:border-blue-500/60',
      },
      {
        tier: 4,
        name: 'Ritmo Semanal',
        shortLabel: 'Nível IV',
        description: 'Gastou em 11 a 15 dias diferentes no mês. Hábito recorrente e equilibrado.',
        requirementLabel: '11 a 15 dias',
        iconName: 'Clock',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/40 to-blue-600/20',
        bgGradient: 'bg-gradient-to-br from-indigo-50 via-white to-blue-100/70 dark:from-indigo-950/50 dark:via-zinc-900 dark:to-blue-950/30',
        borderColor: 'border-indigo-300 dark:border-indigo-400/65',
      },
      {
        tier: 5,
        name: 'Rastreador Fiel',
        shortLabel: 'Nível V',
        description: 'Gastou em 16 a 20 dias diferentes no mês. Registro assíduo da rotina financeira.',
        requirementLabel: '16 a 20 dias',
        iconName: 'Target',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/45 to-fuchsia-600/25',
        bgGradient: 'bg-gradient-to-br from-purple-50 via-white to-fuchsia-100/80 dark:from-purple-950/50 dark:via-zinc-900 dark:to-fuchsia-950/40',
        borderColor: 'border-purple-400 dark:border-purple-400/70',
      },
      {
        tier: 6,
        name: 'Vigilante Diário',
        shortLabel: 'Nível VI',
        description: 'Gastou em 21 a 25 dias diferentes no mês. Olho de águia sobre quase todos os dias.',
        requirementLabel: '21 a 25 dias',
        iconName: 'ShieldAlert',
        themeColor: 'pink',
        accentGlow: 'from-pink-500/50 to-rose-600/25',
        bgGradient: 'bg-gradient-to-br from-pink-50 via-white to-rose-100/80 dark:from-pink-950/60 dark:via-zinc-900 dark:to-rose-950/40',
        borderColor: 'border-pink-400 dark:border-pink-400/80',
      },
      {
        tier: 7,
        name: 'Onipresença Financeira',
        shortLabel: 'Nível VII',
        description: 'Gastou em 26 dias ou mais (ou todos os dias) no mês. Domínio completo de cada centavo 24/7.',
        requirementLabel: '26+ a todos os dias',
        iconName: 'Globe',
        themeColor: 'rainbow',
        accentGlow: 'from-fuchsia-500/45 via-purple-500/35 to-cyan-500/40',
        bgGradient: 'bg-gradient-to-br from-fuchsia-50 via-white to-cyan-100/80 dark:from-fuchsia-950/60 dark:via-zinc-900 dark:to-cyan-950/60',
        borderColor: 'border-fuchsia-400 dark:border-fuchsia-300 shadow-[0_0_20px_rgba(217,70,239,0.2)] dark:shadow-[0_0_20px_rgba(217,70,239,0.35)]',
      },
    ],
  },
  {
    id: 'savings_rate',
    title: 'Cofre & Sobra Positiva',
    subtitle: 'Acumule saldo positivo e faça sobrar dinheiro livre no fechamento de cada mês.',
    categoryLabel: 'Sobra',
    tiers: [
      {
        tier: 1,
        name: 'Primeiro Fôlego',
        shortLabel: 'Nível I',
        description: 'Fechou o mês com saldo positivo de pelo menos R$ 100.',
        requirementLabel: '+ R$ 100 de saldo',
        iconName: 'Sprout',
        themeColor: 'zinc',
        accentGlow: 'from-zinc-400/30 to-zinc-800/15',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-zinc-200/70 dark:from-white/[0.08] dark:via-zinc-900 dark:to-zinc-900/40',
        borderColor: 'border-zinc-300 dark:border-white/25',
      },
      {
        tier: 2,
        name: 'Colchão de Segurança',
        shortLabel: 'Nível II',
        description: 'Fechou o mês com saldo positivo de pelo menos R$ 500.',
        requirementLabel: '+ R$ 500 de saldo',
        iconName: 'Shield',
        themeColor: 'teal',
        accentGlow: 'from-teal-600/35 to-cyan-900/15',
        bgGradient: 'bg-gradient-to-br from-teal-50 via-white to-cyan-100/70 dark:from-teal-950/45 dark:via-zinc-900 dark:to-cyan-900/25',
        borderColor: 'border-teal-300 dark:border-teal-500/60',
      },
      {
        tier: 3,
        name: 'Escudo Protetor',
        shortLabel: 'Nível III',
        description: 'Fechou o mês com sobra de R$ 1.500 ou mais. Uma sólida reserva em construção.',
        requirementLabel: '+ R$ 1.500 de saldo',
        iconName: 'Castle',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/40 to-blue-600/20',
        bgGradient: 'bg-gradient-to-br from-cyan-50 via-white to-blue-100/70 dark:from-cyan-950/50 dark:via-zinc-900 dark:to-blue-950/30',
        borderColor: 'border-cyan-300 dark:border-cyan-400/65',
      },
      {
        tier: 4,
        name: 'Fortaleza do Saldo',
        shortLabel: 'Nível IV',
        description: 'Fechou o mês com mais de R$ 3.000 livres. Paz de espírito garantida.',
        requirementLabel: '+ R$ 3.000 de saldo',
        iconName: 'Gem',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/45 to-purple-600/25',
        bgGradient: 'bg-gradient-to-br from-indigo-50 via-white to-purple-100/80 dark:from-indigo-950/50 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-indigo-400 dark:border-indigo-400/70',
      },
      {
        tier: 5,
        name: 'Represa Dourada',
        shortLabel: 'Nível V',
        description: 'Fechou o mês com mais de R$ 5.000 de sobra líquida.',
        requirementLabel: '+ R$ 5.000 de saldo',
        iconName: 'Landmark',
        themeColor: 'amber',
        accentGlow: 'from-amber-500/45 to-yellow-600/25',
        bgGradient: 'bg-gradient-to-br from-amber-50 via-white to-yellow-100/80 dark:from-amber-950/60 dark:via-zinc-900 dark:to-yellow-950/40',
        borderColor: 'border-amber-400 dark:border-amber-400/80',
      },
      {
        tier: 6,
        name: 'Reserva Imperial',
        shortLabel: 'Nível VI',
        description: 'Fechou o mês acumulando mais de R$ 10.000 de sobra.',
        requirementLabel: '+ R$ 10.000 de saldo',
        iconName: 'Crown',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/50 to-fuchsia-600/30',
        bgGradient: 'bg-gradient-to-br from-purple-50 via-white to-fuchsia-100/80 dark:from-purple-950/60 dark:via-zinc-900 dark:to-fuchsia-950/40',
        borderColor: 'border-purple-400 dark:border-purple-300/80',
      },
      {
        tier: 7,
        name: 'Arca Infinita',
        shortLabel: 'Nível VII',
        description: 'Atingiu mais de R$ 50.000 de saldo positivo acumulado no mês. O ápice do acúmulo de riqueza.',
        requirementLabel: '+ R$ 50.000 de saldo',
        iconName: 'Award',
        themeColor: 'rainbow',
        accentGlow: 'from-white/40 via-amber-400/35 to-purple-500/40',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-purple-100/80 dark:from-white/10 dark:via-zinc-900 dark:to-purple-950/60',
        borderColor: 'border-zinc-400 dark:border-white/50 shadow-[0_0_20px_rgba(24,24,27,0.12)] dark:shadow-[0_0_20px_rgba(255,255,255,0.22)]',
      },
    ],
  },
  {
    id: 'category_mastery',
    title: 'Arquiteto de Caixinhas',
    subtitle: 'Organize suas finanças distribuindo o orçamento em categorias ativas.',
    categoryLabel: 'Organização',
    tiers: [
      {
        tier: 1,
        name: 'Primeiros Passos',
        shortLabel: 'Nível I',
        description: 'Criou de 1 a 2 categorias com orçamento definido no mês.',
        requirementLabel: '1 a 2 categorias',
        iconName: 'Box',
        themeColor: 'slate',
        accentGlow: 'from-slate-500/30 to-zinc-700/20',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-slate-100 dark:from-zinc-800 dark:via-zinc-900 dark:to-slate-900',
        borderColor: 'border-zinc-300 dark:border-zinc-500/60',
      },
      {
        tier: 2,
        name: 'Orçamento Dividido',
        shortLabel: 'Nível II',
        description: 'Criou de 3 a 4 categorias com orçamento no mês.',
        requirementLabel: '3 a 4 categorias',
        iconName: 'Folder',
        themeColor: 'blue',
        accentGlow: 'from-blue-600/35 to-indigo-700/20',
        bgGradient: 'bg-gradient-to-br from-blue-50 via-white to-indigo-100/70 dark:from-blue-950/45 dark:via-zinc-900 dark:to-indigo-950/30',
        borderColor: 'border-blue-300 dark:border-blue-500/60',
      },
      {
        tier: 3,
        name: 'Método dos Potes',
        shortLabel: 'Nível III',
        description: 'Distribuiu o orçamento em 5 a 6 categorias ativas.',
        requirementLabel: '5 a 6 categorias',
        iconName: 'Puzzle',
        themeColor: 'teal',
        accentGlow: 'from-teal-500/40 to-cyan-600/20',
        bgGradient: 'bg-gradient-to-br from-teal-50 via-white to-cyan-100/70 dark:from-teal-950/50 dark:via-zinc-900 dark:to-cyan-950/30',
        borderColor: 'border-teal-300 dark:border-teal-400/65',
      },
      {
        tier: 4,
        name: 'Estrategista Financeiro',
        shortLabel: 'Nível IV',
        description: 'Distribuiu o orçamento em 7 a 8 categorias no mês.',
        requirementLabel: '7 a 8 categorias',
        iconName: 'Brain',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/40 to-blue-600/25',
        bgGradient: 'bg-gradient-to-br from-cyan-50 via-white to-blue-100/80 dark:from-cyan-950/50 dark:via-zinc-900 dark:to-blue-950/40',
        borderColor: 'border-cyan-400 dark:border-cyan-400/70',
      },
      {
        tier: 5,
        name: 'Maestro das Caixinhas',
        shortLabel: 'Nível V',
        description: 'Manteve de 9 a 11 categorias ativas planejadas.',
        requirementLabel: '9 a 11 categorias',
        iconName: 'Sliders',
        themeColor: 'fuchsia',
        accentGlow: 'from-fuchsia-500/45 to-purple-600/25',
        bgGradient: 'bg-gradient-to-br from-fuchsia-50 via-white to-purple-100/80 dark:from-fuchsia-950/50 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-fuchsia-400 dark:border-fuchsia-400/75',
      },
      {
        tier: 6,
        name: 'Engrenagem Mestra',
        shortLabel: 'Nível VI',
        description: 'Orçamento milimétrico com 12 a 15 categorias no mês.',
        requirementLabel: '12 a 15 categorias',
        iconName: 'Cog',
        themeColor: 'amber',
        accentGlow: 'from-amber-500/50 to-orange-600/30',
        bgGradient: 'bg-gradient-to-br from-amber-50 via-white to-orange-100/80 dark:from-amber-950/60 dark:via-zinc-900 dark:to-orange-950/40',
        borderColor: 'border-amber-400 dark:border-amber-300/80',
      },
      {
        tier: 7,
        name: 'Centro de Controle Cósmico',
        shortLabel: 'Nível VII',
        description: 'Mais de 16 categorias organizadas no mês. Controle absoluto de cada vertente de gastos.',
        requirementLabel: '16+ categorias',
        iconName: 'Compass',
        themeColor: 'rainbow',
        accentGlow: 'from-purple-500/40 via-cyan-400/35 to-white/40',
        bgGradient: 'bg-gradient-to-br from-purple-50 via-white to-zinc-100 dark:from-purple-950/60 dark:via-zinc-900 dark:to-white/10',
        borderColor: 'border-purple-400 dark:border-purple-300 shadow-[0_0_20px_rgba(168,85,247,0.2)] dark:shadow-[0_0_20px_rgba(168,85,247,0.35)]',
      },
    ],
  },
  {
    id: 'app_usage_time',
    title: 'Tempo de Casa & Lealdade',
    subtitle: 'Comprova sua constância e lealdade organizando o futuro com o Pila.',
    categoryLabel: 'Lealdade',
    tiers: [
      {
        tier: 1,
        name: 'Recruta Pila',
        shortLabel: '1 Mês',
        description: 'Completou 1 mês de uso ativo do aplicativo.',
        requirementLabel: '1 mês de uso',
        iconName: 'BadgeCheck',
        themeColor: 'slate',
        accentGlow: 'from-slate-500/30 to-zinc-700/20',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-slate-100 dark:from-zinc-800 dark:via-zinc-900 dark:to-slate-900',
        borderColor: 'border-zinc-300 dark:border-zinc-500/60',
      },
      {
        tier: 2,
        name: 'Veterano da Casa',
        shortLabel: '3 Meses',
        description: 'Completou 3 meses no controle das suas finanças.',
        requirementLabel: '3 meses de uso',
        iconName: 'Medal',
        themeColor: 'amber',
        accentGlow: 'from-amber-600/35 to-orange-700/20',
        bgGradient: 'bg-gradient-to-br from-amber-50 via-white to-orange-100/70 dark:from-amber-950/45 dark:via-zinc-900 dark:to-orange-950/30',
        borderColor: 'border-amber-300 dark:border-amber-500/60',
      },
      {
        tier: 3,
        name: 'Mestre do Orçamento',
        shortLabel: '6 Meses',
        description: 'Meio ano mantendo cada mês nos trilhos.',
        requirementLabel: '6 meses de uso',
        iconName: 'Award',
        themeColor: 'zinc',
        accentGlow: 'from-zinc-400/40 to-slate-600/20',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-slate-100 dark:from-white/[0.08] dark:via-zinc-900 dark:to-slate-900/40',
        borderColor: 'border-zinc-300 dark:border-white/30',
      },
      {
        tier: 4,
        name: 'Guardião do Cofre',
        shortLabel: '1 Ano',
        description: '1 ano inteiro construindo independência financeira.',
        requirementLabel: '1 ano de uso',
        iconName: 'Shield',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/40 to-blue-600/25',
        bgGradient: 'bg-gradient-to-br from-cyan-50 via-white to-blue-100/80 dark:from-cyan-950/50 dark:via-zinc-900 dark:to-blue-950/40',
        borderColor: 'border-cyan-400 dark:border-cyan-400/70',
      },
      {
        tier: 5,
        name: 'Lenda dos Boletos',
        shortLabel: '2 Anos',
        description: '2 anos superando todas as faturas e economizando com maestria.',
        requirementLabel: '2 anos de uso',
        iconName: 'Flame',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/45 to-purple-600/25',
        bgGradient: 'bg-gradient-to-br from-indigo-50 via-white to-purple-100/80 dark:from-indigo-950/50 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-indigo-400 dark:border-indigo-400/75',
      },
      {
        tier: 6,
        name: 'Patriarca da Prosperidade',
        shortLabel: '5 Anos',
        description: '5 anos de legado e planejamento inabalável.',
        requirementLabel: '5 anos de uso',
        iconName: 'ShieldCheck',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/50 to-pink-600/30',
        bgGradient: 'bg-gradient-to-br from-purple-50 via-white to-pink-100/80 dark:from-purple-950/60 dark:via-zinc-900 dark:to-pink-950/40',
        borderColor: 'border-purple-400 dark:border-purple-300/80',
      },
      {
        tier: 7,
        name: 'Imortal Pila',
        shortLabel: '10+ Anos',
        description: 'Uma década de glória financeira. Um monumento vivo da comunidade Pila!',
        requirementLabel: '10+ anos de uso',
        iconName: 'Crown',
        themeColor: 'rainbow',
        accentGlow: 'from-white/40 via-cyan-400/35 to-purple-500/40',
        bgGradient: 'bg-gradient-to-br from-zinc-100 via-white to-purple-100/80 dark:from-white/10 dark:via-zinc-900 dark:to-purple-950/60',
        borderColor: 'border-zinc-400 dark:border-white/50 shadow-[0_0_25px_rgba(24,24,27,0.12)] dark:shadow-[0_0_25px_rgba(255,255,255,0.25)]',
      },
    ],
  },
  {
    id: 'creator_special',
    title: '👑 Arquiteto Pila',
    subtitle: 'A insígnia mais mítica, exclusiva e secreta de todo o ecossistema Pila.',
    categoryLabel: 'Lendária',
    isSpecial: true,
    tiers: [
      {
        tier: 1,
        name: 'Arquiteto Supremo Pila',
        shortLabel: 'SUPREMA',
        description:
          'Dedicada exclusivamente ao Arquiteto e Dono do aplicativo. Concedida apenas àquele que possui a chave primordial do Pila.',
        requirementLabel: 'Seja o Nevasca',
        iconName: 'Crown',
        themeColor: 'god',
        accentGlow: 'from-amber-400/50 via-purple-500/45 to-white/50',
        bgGradient: 'bg-gradient-to-br from-amber-50 via-purple-50 to-zinc-100 dark:from-amber-950/80 dark:via-purple-950/60 dark:to-zinc-900/80',
        borderColor: 'border-amber-400 dark:border-amber-300 ring-2 ring-purple-500/30 dark:ring-purple-500/50 shadow-[0_0_25px_rgba(245,158,11,0.25)] dark:shadow-[0_0_30px_rgba(251,191,36,0.5)]',
      },
    ],
  },
];

/**
 * Normalizes username (removes leading @, lowercases, trims)
 */
export function normalizeUsername(input: string): string {
  return (input || '').trim().replace(/^@+/, '').trim().toLowerCase();
}

/**
 * Checks if username is the creator
 */
export function isCreatorUsername(username: string): boolean {
  return normalizeUsername(username) === 'nevascaaw';
}

/**
 * Format month and year into human friendly label: "Novembro de 2026"
 */
export function formatMonthYearLabel(month: number, year: number): string {
  const name = MONTH_NAMES[month - 1] || `Mês ${month}`;
  return `${name} de ${year}`;
}

/**
 * Evaluates monthly income tier based on user-provided brackets:
 * 0 - 1000: Tier 1
 * 1000 - 3000: Tier 2
 * 3000 - 5000: Tier 3
 * 5000 - 10000: Tier 4
 * 10k+: Tier 5
 * 100k+: Tier 6
 * 1kk+: Tier 7
 */
export function getIncomeTier(income: number): number {
  if (income >= 1000000) return 7;
  if (income >= 100000) return 6;
  if (income >= 10000) return 5;
  if (income >= 5000) return 4;
  if (income >= 3000) return 3;
  if (income >= 1000) return 2;
  if (income > 0) return 1;
  return 0;
}

/**
 * Evaluates income entries count tier:
 * 1 - 3: Tier 1
 * 3 - 5: Tier 2 (>= 3)
 * 5 - 10: Tier 3 (>= 5)
 * 10+: Tier 4 (>= 10)
 * 30+: Tier 5 (>= 30)
 * 50+: Tier 6 (>= 50)
 * 100+: Tier 7 (>= 100)
 */
export function getIncomeEntriesTier(count: number): number {
  if (count >= 100) return 7;
  if (count >= 50) return 6;
  if (count >= 30) return 5;
  if (count >= 10) return 4;
  if (count >= 5) return 3;
  if (count >= 3) return 2;
  if (count >= 1) return 1;
  return 0;
}

/**
 * Evaluates spending amount tier:
 * 0 - 500: Tier 1
 * 500 - 1000: Tier 2
 * 1000 - 3000: Tier 3
 * 3000 - 5000: Tier 4
 * 5000 - 10000: Tier 5
 * 10k+: Tier 6
 * 100k+: Tier 7
 */
export function getSpentAmountTier(totalSpent: number): number {
  if (totalSpent >= 100000) return 7;
  if (totalSpent >= 10000) return 6;
  if (totalSpent >= 5000) return 5;
  if (totalSpent >= 3000) return 4;
  if (totalSpent >= 1000) return 3;
  if (totalSpent >= 500) return 2;
  if (totalSpent > 0) return 1;
  return 0;
}

/**
 * Counts distinct days that had expenses registered in a month
 */
export function countDistinctSpendingDays(monthData: MonthData): number {
  const distinctDays = new Set<string>();
  for (const cat of monthData.categories || []) {
    for (const exp of cat.expenses || []) {
      if (exp.kind === 'refund') continue;
      if (exp.date) {
        // exp.date is YYYY-MM-DD or ISO
        const dayPart = exp.date.split('T')[0];
        distinctDays.add(dayPart);
      } else if (exp.createdAt) {
        const dayPart = new Date(exp.createdAt).toISOString().split('T')[0];
        distinctDays.add(dayPart);
      } else {
        distinctDays.add(`exp-${exp.id}`);
      }
    }
  }
  return distinctDays.size;
}

/**
 * Evaluates active spending days tier:
 * 0 - 2: Tier 1
 * 5 - 10: Tier 2 (>= 5)
 * 10 - 15: Tier 3 (>= 10)
 * 15 - 20: Tier 4 (>= 15)
 * 20 - 25: Tier 5 (>= 20)
 * 25 - todos os dias: Tier 6 (>= 25)
 */
export function getActiveDaysTier(daysCount: number): number {
  if (daysCount >= 26) return 7;
  if (daysCount >= 21) return 6;
  if (daysCount >= 16) return 5;
  if (daysCount >= 11) return 4;
  if (daysCount >= 6) return 3;
  if (daysCount >= 3) return 2;
  if (daysCount >= 1) return 1;
  return 0;
}

/**
 * Evaluates savings rate / remaining positive balance tier:
 * Tier 1: >= R$ 100
 * Tier 2: >= R$ 500
 * Tier 3: >= R$ 1.500
 * Tier 4: >= R$ 3.000
 * Tier 5: >= R$ 5.000
 * Tier 6: >= R$ 10.000
 * Tier 7: >= R$ 50.000
 */
export function getSavingsTier(remaining: number): number {
  if (remaining >= 50000) return 7;
  if (remaining >= 10000) return 6;
  if (remaining >= 5000) return 5;
  if (remaining >= 3000) return 4;
  if (remaining >= 1500) return 3;
  if (remaining >= 500) return 2;
  if (remaining >= 100) return 1;
  return 0;
}

/**
 * Evaluates category mastery tier (active budgeted categories in month):
 * Tier 1: 1-2 categories (>= 1)
 * Tier 2: 3-4 categories (>= 3)
 * Tier 3: 5-6 categories (>= 5)
 * Tier 4: 7-8 categories (>= 7)
 * Tier 5: 9-11 categories (>= 9)
 * Tier 6: 12-15 categories (>= 12)
 * Tier 7: 16+ categories (>= 16)
 */
export function getCategoryMasteryTier(count: number): number {
  if (count >= 16) return 7;
  if (count >= 12) return 6;
  if (count >= 9) return 5;
  if (count >= 7) return 4;
  if (count >= 5) return 3;
  if (count >= 3) return 2;
  if (count >= 1) return 1;
  return 0;
}

/**
 * Returns distinct emoji icon for every single badge and tier.
 * Higher tiers feature more badass symbols.
 */
export function getBadgeTierIcon(badgeId: string, tier: number): string {
  if (tier <= 0) return '🔒';
  switch (badgeId) {
    case 'income_tier': {
      const icons = ['🪙', '🥉', '🥈', '🥇', '💎', '👑', '🪐'];
      return icons[tier - 1] || '💰';
    }
    case 'income_entries': {
      const icons = ['💧', '🌊', '⚡', '🌩️', '🔄', '🖨️', '🌪️'];
      return icons[tier - 1] || '💵';
    }
    case 'spent_amount': {
      const icons = ['🪶', '🧭', '⚖️', '🏎️', '💳', '🐋', '🚀'];
      return icons[tier - 1] || '📊';
    }
    case 'active_days': {
      const icons = ['👁️', '👣', '📅', '⏱️', '🎯', '🦅', '🌐'];
      return icons[tier - 1] || '🗓️';
    }
    case 'savings_rate': {
      const icons = ['🌱', '🛡️', '🏰', '💎', '🏛️', '👑', '✨'];
      return icons[tier - 1] || '🏦';
    }
    case 'category_mastery': {
      const icons = ['📦', '🗂️', '🧩', '🧠', '🎛️', '⚙️', '🌌'];
      return icons[tier - 1] || '📁';
    }
    case 'app_usage_time': {
      const icons = ['🎖️', '🏅', '🏆', '🛡️', '🔥', '✨', '👑'];
      return icons[tier - 1] || '⏳';
    }
    case 'creator_special':
      return '👑';
    default:
      return '⭐';
  }
}

/**
 * Tier visual metadata for canvas export rendering
 */
export function getTierVisualConfig(tier: number, isSpecial?: boolean) {
  if (isSpecial) {
    return {
      name: 'LENDÁRIA',
      color: '#fbbf24',
      ringColor: '#f59e0b',
      glowColor: 'rgba(251, 191, 36, 0.45)',
      bgColor: 'rgba(38, 24, 2, 0.95)',
      borderColor: 'rgba(251, 191, 36, 0.85)',
      auraType: 'god',
    };
  }

  switch (tier) {
    case 7:
      return {
        name: 'TITÃ CÓSMICO',
        color: '#f4f4f5',
        ringColor: '#a855f7',
        glowColor: 'rgba(168, 85, 247, 0.45)',
        bgColor: 'rgba(28, 14, 46, 0.92)',
        borderColor: 'rgba(168, 85, 247, 0.8)',
        auraType: 'rainbow',
      };
    case 6:
      return {
        name: 'MESTRE IMPERIAL',
        color: '#f43f5e',
        ringColor: '#e11d48',
        glowColor: 'rgba(244, 63, 94, 0.4)',
        bgColor: 'rgba(40, 10, 20, 0.9)',
        borderColor: 'rgba(244, 63, 94, 0.75)',
        auraType: 'crimson',
      };
    case 5:
      return {
        name: 'DIAMANTE',
        color: '#c084fc',
        ringColor: '#9333ea',
        glowColor: 'rgba(147, 51, 234, 0.35)',
        bgColor: 'rgba(26, 16, 44, 0.85)',
        borderColor: 'rgba(192, 132, 252, 0.65)',
        auraType: 'violet',
      };
    case 4:
      return {
        name: 'PLATINA',
        color: '#38bdf8',
        ringColor: '#0284c7',
        glowColor: 'rgba(56, 189, 248, 0.35)',
        bgColor: 'rgba(12, 28, 44, 0.85)',
        borderColor: 'rgba(56, 189, 248, 0.6)',
        auraType: 'cyan',
      };
    case 3:
      return {
        name: 'OURO',
        color: '#facc15',
        ringColor: '#ca8a04',
        glowColor: 'rgba(250, 204, 21, 0.35)',
        bgColor: 'rgba(36, 30, 10, 0.85)',
        borderColor: 'rgba(250, 204, 21, 0.6)',
        auraType: 'gold',
      };
    case 2:
      return {
        name: 'PRATA',
        color: '#94a3b8',
        ringColor: '#64748b',
        glowColor: 'rgba(148, 163, 184, 0.25)',
        bgColor: 'rgba(24, 27, 34, 0.85)',
        borderColor: 'rgba(148, 163, 184, 0.5)',
        auraType: 'silver',
      };
    case 1:
      return {
        name: 'BRONZE',
        color: '#d97706',
        ringColor: '#b45309',
        glowColor: 'rgba(217, 119, 6, 0.25)',
        bgColor: 'rgba(28, 20, 12, 0.85)',
        borderColor: 'rgba(217, 119, 6, 0.5)',
        auraType: 'bronze',
      };
    default:
      return {
        name: 'BLOQUEADO',
        color: '#71717a',
        ringColor: '#3f3f46',
        glowColor: 'rgba(0,0,0,0)',
        bgColor: 'rgba(18, 18, 20, 0.6)',
        borderColor: 'rgba(255, 255, 255, 0.08)',
        auraType: 'locked',
      };
  }
}

/**
 * Calculates app usage time in approximate months
 */
export function calculateUsageMonths(createdAtISO: string, referenceDate: Date = new Date()): number {
  const created = new Date(createdAtISO);
  if (isNaN(created.getTime())) return 1;

  const yearsDiff = referenceDate.getFullYear() - created.getFullYear();
  const monthsDiff = referenceDate.getMonth() - created.getMonth();
  const daysDiff = referenceDate.getDate() - created.getDate();

  let totalMonths = yearsDiff * 12 + monthsDiff;
  if (daysDiff >= 0) {
    // Current day is on or after creation day
  } else {
    // If not yet reached the day of the month, subtract a fractional or count 0
    totalMonths = Math.max(0, totalMonths - 1);
  }

  // At least 1 month if created in past or equal
  return Math.max(0, totalMonths);
}

/**
 * Evaluates usage time tier:
 * 1 mês: Tier 1 (>= 1 month)
 * 3 meses: Tier 2 (>= 3 months)
 * 6 meses: Tier 3 (>= 6 months)
 * 1 ano: Tier 4 (>= 12 months)
 * 2 anos: Tier 5 (>= 24 months)
 * 5 anos: Tier 6 (>= 60 months)
 * 10+ anos: Tier 7 (>= 120 months)
 */
export function getUsageTimeTier(months: number): number {
  if (months >= 120) return 7;
  if (months >= 60) return 6;
  if (months >= 24) return 5;
  if (months >= 12) return 4;
  if (months >= 6) return 3;
  if (months >= 3) return 2;
  if (months >= 1) return 1;
  return 0;
}

/**
 * Master Badge Evaluator & Permanent Unlocking Engine:
 * Analyzes historical app data and user profile to calculate and permanently update unlocked badges.
 *
 * CRITICAL RULE: "todas as conquistas em relacao a mes ou determinado mes, se conseguir uma vez,
 * ela fica pra sempre e mostra a data que conseguiu ela"
 */
export function evaluateAllBadges(
  profile: UserProfile,
  appData: AppData,
  currentEvaluationDate: Date = new Date()
): Record<string, UnlockedBadgeState> {
  const updatedBadges: Record<string, UnlockedBadgeState> = {
    ...(profile.unlockedBadges || {}),
  };

  const ensureBadgeState = (badgeId: string): UnlockedBadgeState => {
    if (!updatedBadges[badgeId]) {
      updatedBadges[badgeId] = {
        highestTier: 0,
        unlockedAt: '',
        tierHistory: {},
      };
    }
    return updatedBadges[badgeId];
  };

  const registerTier = (badgeId: string, tier: number, dateLabel: string) => {
    if (tier <= 0) return;
    const badgeState = ensureBadgeState(badgeId);

    // Save date in tier history if not already recorded
    if (!badgeState.tierHistory[tier]) {
      badgeState.tierHistory[tier] = dateLabel;
    }

    // Upgrade highest tier if greater
    if (tier > badgeState.highestTier) {
      badgeState.highestTier = tier;
      badgeState.unlockedAt = dateLabel;
    }
  };

  // 1. Scan all historical months in appData
  const monthsList = Object.values(appData.months || {});
  for (const monthData of monthsList) {
    const summary = calculateMonthSummary(monthData);
    const dateLabel = formatMonthYearLabel(monthData.month, monthData.year);

    // Category 1: Income
    const incomeTier = getIncomeTier(summary.income);
    if (incomeTier > 0) {
      // Also register all lower tiers if we jumped to a higher one
      for (let t = 1; t <= incomeTier; t++) {
        registerTier('income_tier', t, dateLabel);
      }
    }

    // Category 2: Income entries count (counts entries or at least 1 if monthly income was registered)
    const entriesCount = Math.max((monthData.incomes || []).length, (monthData.income || 0) > 0 ? 1 : 0);
    const entriesTier = getIncomeEntriesTier(entriesCount);
    if (entriesTier > 0) {
      for (let t = 1; t <= entriesTier; t++) {
        registerTier('income_entries', t, dateLabel);
      }
    }

    // Category 3: Spent amount
    const spentTier = getSpentAmountTier(summary.totalSpent);
    if (spentTier > 0) {
      for (let t = 1; t <= spentTier; t++) {
        registerTier('spent_amount', t, dateLabel);
      }
    }

    // Category 4: Active spending days
    const activeDays = countDistinctSpendingDays(monthData);
    const daysTier = getActiveDaysTier(activeDays);
    if (daysTier > 0) {
      for (let t = 1; t <= daysTier; t++) {
        registerTier('active_days', t, dateLabel);
      }
    }

    // Category 5: Savings rate / remaining positive balance
    const savingsTier = getSavingsTier(summary.totalRemaining);
    if (savingsTier > 0) {
      for (let t = 1; t <= savingsTier; t++) {
        registerTier('savings_rate', t, dateLabel);
      }
    }

    // Category 6: Category mastery (active planned categories)
    const plannedCategoriesCount = (monthData.categories || []).filter((c) => (c.budgeted || 0) > 0).length;
    const categoryTier = getCategoryMasteryTier(plannedCategoriesCount);
    if (categoryTier > 0) {
      for (let t = 1; t <= categoryTier; t++) {
        registerTier('category_mastery', t, dateLabel);
      }
    }
  }

  // 2. Category 5: Creator Special Badge (@nevascaaw)
  const isCreator = isCreatorUsername(profile.username);
  if (isCreator) {
    const todayLabel = currentEvaluationDate.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    registerTier('creator_special', 1, todayLabel);
  } else {
    delete updatedBadges['creator_special'];
  }

  // 3. Category 6: App usage time (recognizes profile creation and historical recorded months)
  let earliestTimestamp = profile.createdAt ? new Date(profile.createdAt).getTime() : Date.now();
  for (const [mKey, mData] of Object.entries(appData.months || {})) {
    if ((mData.income || 0) > 0 || (mData.categories || []).some((c) => (c.expenses || []).length > 0)) {
      const [y, m] = mKey.split('-').map(Number);
      if (y && m) {
        const monthStart = new Date(y, m - 1, 1).getTime();
        if (monthStart < earliestTimestamp) {
          earliestTimestamp = monthStart;
        }
      }
    }
  }
  const createdDate = new Date(earliestTimestamp).toISOString();
  const usageMonths = calculateUsageMonths(createdDate, currentEvaluationDate);
  const usageTier = getUsageTimeTier(usageMonths);
  if (usageTier > 0) {
    const todayLabel = currentEvaluationDate.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    for (let t = 1; t <= usageTier; t++) {
      registerTier('app_usage_time', t, todayLabel);
    }
  }

  return updatedBadges;
}

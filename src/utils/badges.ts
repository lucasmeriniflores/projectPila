import { AppData, MonthData } from '../types/finance';
import { BadgeDefinition, UnlockedBadgeState, UserProfile } from '../types/profile';
import {
  calculateCumulativeGoalSaved,
  calculateMonthSummary,
  MONTH_NAMES,
} from './finance';

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'cofrinho_builder',
    title: 'Cofres & Reservas',
    subtitle: 'Separe dinheiro nos Cofrinhos do Pila e construa sua reserva acumulada.',
    categoryLabel: 'Cofrinhos',
    tiers: [
      {
        tier: 1,
        name: 'Primeira Moeda',
        shortLabel: 'Nível I',
        description: 'Acumulou pelo menos R$ 50 em cofrinhos do Pila.',
        requirementLabel: 'R$ 50+ guardados',
        iconName: 'PiggyBank',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/30 to-teal-500/15',
        bgGradient:
          'bg-gradient-to-br from-cyan-50 via-white to-teal-100/70 dark:from-cyan-950/45 dark:via-zinc-900 dark:to-teal-900/25',
        borderColor: 'border-cyan-300 dark:border-cyan-500/55',
      },
      {
        tier: 2,
        name: 'Reserva em Curso',
        shortLabel: 'Nível II',
        description: 'Acumulou R$ 250 ou mais em seus cofrinhos.',
        requirementLabel: 'R$ 250+ guardados',
        iconName: 'PiggyBank',
        themeColor: 'teal',
        accentGlow: 'from-teal-500/35 to-emerald-500/20',
        bgGradient:
          'bg-gradient-to-br from-teal-50 via-white to-emerald-100/70 dark:from-teal-950/45 dark:via-zinc-900 dark:to-emerald-900/25',
        borderColor: 'border-teal-300 dark:border-teal-500/60',
      },
      {
        tier: 3,
        name: 'Colchão Pila',
        shortLabel: 'Nível III',
        description: 'Alcançou R$ 1.000 guardados em cofrinhos.',
        requirementLabel: 'R$ 1.000+ guardados',
        iconName: 'Shield',
        themeColor: 'emerald',
        accentGlow: 'from-emerald-500/40 to-teal-600/20',
        bgGradient:
          'bg-gradient-to-br from-emerald-50 via-white to-teal-100/70 dark:from-emerald-950/50 dark:via-zinc-900 dark:to-teal-950/30',
        borderColor: 'border-emerald-300 dark:border-emerald-400/65',
      },
      {
        tier: 4,
        name: 'Fôlego Sólido',
        shortLabel: 'Nível IV',
        description: 'Superou R$ 2.500 acumulados em reservas.',
        requirementLabel: 'R$ 2.500+ guardados',
        iconName: 'Vault',
        themeColor: 'sky',
        accentGlow: 'from-sky-500/40 to-indigo-600/20',
        bgGradient:
          'bg-gradient-to-br from-sky-50 via-white to-indigo-100/80 dark:from-sky-950/50 dark:via-zinc-900 dark:to-indigo-950/35',
        borderColor: 'border-sky-400 dark:border-sky-400/70',
      },
      {
        tier: 5,
        name: 'CofreBlindado',
        shortLabel: 'Nível V',
        description: 'Acumulou R$ 5.000 ou mais com constância mensal.',
        requirementLabel: 'R$ 5.000+ guardados',
        iconName: 'Gem',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/45 to-purple-600/25',
        bgGradient:
          'bg-gradient-to-br from-indigo-50 via-white to-purple-100/80 dark:from-indigo-950/55 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-indigo-400 dark:border-indigo-400/75',
      },
      {
        tier: 6,
        name: 'Patrimônio Vivo',
        shortLabel: 'Nível VI',
        description: 'Acumulou R$ 15.000+ nos seus cofrinhos Pila.',
        requirementLabel: 'R$ 15.000+ guardados',
        iconName: 'Landmark',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/50 to-fuchsia-600/30',
        bgGradient:
          'bg-gradient-to-br from-purple-50 via-white to-fuchsia-100/80 dark:from-purple-950/60 dark:via-zinc-900 dark:to-fuchsia-950/40',
        borderColor: 'border-purple-400 dark:border-purple-300/80',
      },
      {
        tier: 7,
        name: 'Cofre Supremo',
        shortLabel: 'Nível VII',
        description: 'Mais de R$ 50.000 acumulados em reservas no Pila.',
        requirementLabel: 'R$ 50.000+ guardados',
        iconName: 'Crown',
        themeColor: 'rainbow',
        accentGlow: 'from-cyan-400/45 via-emerald-400/35 to-purple-500/40',
        bgGradient:
          'bg-gradient-to-br from-cyan-50 via-white to-purple-100/80 dark:from-cyan-950/60 dark:via-zinc-900 dark:to-purple-950/60',
        borderColor: 'border-cyan-400 dark:border-cyan-300',
      },
    ],
  },
  {
    id: 'habit_discipline',
    title: 'Ritmo de Hábitos',
    subtitle: 'Marque seus hábitos na Rotina e transforme constância em estilo de vida.',
    categoryLabel: 'Hábitos',
    tiers: [
      {
        tier: 1,
        name: 'Primeiro Check',
        shortLabel: 'Nível I',
        description: 'Registrou seu primeiro hábito concluído na Rotina.',
        requirementLabel: '1 check-in',
        iconName: 'Check',
        themeColor: 'emerald',
        accentGlow: 'from-emerald-500/30 to-teal-500/15',
        bgGradient:
          'bg-gradient-to-br from-emerald-50 via-white to-teal-100/70 dark:from-emerald-950/45 dark:via-zinc-900 dark:to-teal-900/20',
        borderColor: 'border-emerald-300 dark:border-emerald-500/50',
      },
      {
        tier: 2,
        name: 'Pegando Embalo',
        shortLabel: 'Nível II',
        description: 'Completou 5 check-ins de hábitos na Rotina.',
        requirementLabel: '5 check-ins',
        iconName: 'Flame',
        themeColor: 'amber',
        accentGlow: 'from-amber-500/35 to-orange-500/20',
        bgGradient:
          'bg-gradient-to-br from-amber-50 via-white to-orange-100/70 dark:from-amber-950/45 dark:via-zinc-900 dark:to-orange-900/25',
        borderColor: 'border-amber-300 dark:border-amber-500/60',
      },
      {
        tier: 3,
        name: 'Cadência Firme',
        shortLabel: 'Nível III',
        description: 'Completou 15 check-ins de hábitos.',
        requirementLabel: '15 check-ins',
        iconName: 'Activity',
        themeColor: 'orange',
        accentGlow: 'from-orange-500/40 to-amber-600/20',
        bgGradient:
          'bg-gradient-to-br from-orange-50 via-white to-amber-100/75 dark:from-orange-950/50 dark:via-zinc-900 dark:to-amber-950/30',
        borderColor: 'border-orange-300 dark:border-orange-400/65',
      },
      {
        tier: 4,
        name: 'Semana Invicta',
        shortLabel: 'Nível IV',
        description: 'Completou 30 check-ins na Rotina do Pila.',
        requirementLabel: '30 check-ins',
        iconName: 'Zap',
        themeColor: 'teal',
        accentGlow: 'from-teal-400/45 to-emerald-600/25',
        bgGradient:
          'bg-gradient-to-br from-teal-50 via-white to-emerald-100/80 dark:from-teal-950/50 dark:via-zinc-900 dark:to-emerald-950/40',
        borderColor: 'border-teal-400 dark:border-teal-300/70',
      },
      {
        tier: 5,
        name: 'Rotina Blindada',
        shortLabel: 'Nível V',
        description: 'Completou 60 check-ins de hábitos.',
        requirementLabel: '60 check-ins',
        iconName: 'Shield',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/50 to-purple-600/25',
        bgGradient:
          'bg-gradient-to-br from-indigo-50 via-white to-purple-100/80 dark:from-indigo-950/60 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-indigo-400 dark:border-indigo-400/80',
      },
      {
        tier: 6,
        name: 'Mestre do Hábito',
        shortLabel: 'Nível VI',
        description: 'Completou 120 check-ins acumulados.',
        requirementLabel: '120 check-ins',
        iconName: 'Award',
        themeColor: 'fuchsia',
        accentGlow: 'from-fuchsia-500/55 to-pink-600/30',
        bgGradient:
          'bg-gradient-to-br from-fuchsia-50 via-white to-pink-100/80 dark:from-fuchsia-950/60 dark:via-zinc-900 dark:to-pink-950/40',
        borderColor: 'border-fuchsia-400 dark:border-fuchsia-400/80',
      },
      {
        tier: 7,
        name: 'Disciplina Inabalável',
        shortLabel: 'Nível VII',
        description: 'Superou 250 check-ins de hábitos concluídos.',
        requirementLabel: '250+ check-ins',
        iconName: 'Crown',
        themeColor: 'rainbow',
        accentGlow: 'from-amber-400/40 via-emerald-400/30 to-indigo-500/40',
        bgGradient:
          'bg-gradient-to-br from-amber-50 via-white to-emerald-100/80 dark:from-amber-950/60 dark:via-zinc-900 dark:to-emerald-950/60',
        borderColor: 'border-amber-400 dark:border-amber-300',
      },
    ],
  },
  {
    id: 'agenda_planner',
    title: 'Mestre da Agenda',
    subtitle: 'Planeje compromissos e dê check em cada tarefa e pagamento do calendário.',
    categoryLabel: 'Agenda',
    tiers: [
      {
        tier: 1,
        name: 'Primeiro Compromisso',
        shortLabel: 'Nível I',
        description: 'Concluiu seu primeiro compromisso na Agenda.',
        requirementLabel: '1 concluído',
        iconName: 'Calendar',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/30 to-blue-500/15',
        bgGradient:
          'bg-gradient-to-br from-indigo-50 via-white to-blue-100/70 dark:from-indigo-950/40 dark:via-zinc-900 dark:to-blue-900/20',
        borderColor: 'border-indigo-300 dark:border-indigo-500/50',
      },
      {
        tier: 2,
        name: 'Horário em Dia',
        shortLabel: 'Nível II',
        description: 'Concluiu 3 compromissos na Agenda.',
        requirementLabel: '3 concluídos',
        iconName: 'Clock',
        themeColor: 'blue',
        accentGlow: 'from-blue-500/35 to-cyan-500/15',
        bgGradient:
          'bg-gradient-to-br from-blue-50 via-white to-cyan-100/70 dark:from-blue-950/45 dark:via-zinc-900 dark:to-cyan-900/25',
        borderColor: 'border-blue-300 dark:border-blue-500/60',
      },
      {
        tier: 3,
        name: 'Semana Organizada',
        shortLabel: 'Nível III',
        description: 'Concluiu 7 compromissos na Agenda.',
        requirementLabel: '7 concluídos',
        iconName: 'CalendarCheck',
        themeColor: 'sky',
        accentGlow: 'from-sky-500/40 to-blue-600/20',
        bgGradient:
          'bg-gradient-to-br from-sky-50 via-white to-blue-100/70 dark:from-sky-950/50 dark:via-zinc-900 dark:to-blue-950/30',
        borderColor: 'border-sky-300 dark:border-sky-400/65',
      },
      {
        tier: 4,
        name: 'Zero Atrasos',
        shortLabel: 'Nível IV',
        description: 'Concluiu 15 compromissos marcados.',
        requirementLabel: '15 concluídos',
        iconName: 'Check',
        themeColor: 'violet',
        accentGlow: 'from-violet-500/40 to-purple-600/20',
        bgGradient:
          'bg-gradient-to-br from-violet-50 via-white to-purple-100/80 dark:from-violet-950/50 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-violet-400 dark:border-violet-400/70',
      },
      {
        tier: 5,
        name: 'Agenda Cirúrgica',
        shortLabel: 'Nível V',
        description: 'Concluiu 30 compromissos no Pila.',
        requirementLabel: '30 concluídos',
        iconName: 'Target',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/45 to-indigo-700/25',
        bgGradient:
          'bg-gradient-to-br from-purple-50 via-white to-indigo-100/80 dark:from-purple-950/55 dark:via-zinc-900 dark:to-indigo-950/40',
        borderColor: 'border-purple-400 dark:border-purple-400/75',
      },
      {
        tier: 6,
        name: 'Executivo Pila',
        shortLabel: 'Nível VI',
        description: 'Concluiu 60 compromissos na sua agenda.',
        requirementLabel: '60 concluídos',
        iconName: 'Award',
        themeColor: 'rose',
        accentGlow: 'from-rose-500/45 to-indigo-500/25',
        bgGradient:
          'bg-gradient-to-br from-rose-50 via-white to-indigo-100/80 dark:from-rose-950/60 dark:via-zinc-900 dark:to-indigo-950/40',
        borderColor: 'border-rose-400 dark:border-rose-400/80',
      },
      {
        tier: 7,
        name: 'Senhor do Tempo',
        shortLabel: 'Nível VII',
        description: 'Alcançou 100 ou mais compromissos concluídos.',
        requirementLabel: '100+ concluídos',
        iconName: 'Crown',
        themeColor: 'rainbow',
        accentGlow: 'from-indigo-500/45 via-purple-500/35 to-cyan-500/40',
        bgGradient:
          'bg-gradient-to-br from-indigo-50 via-white to-cyan-100/80 dark:from-indigo-950/60 dark:via-zinc-900 dark:to-cyan-950/60',
        borderColor: 'border-indigo-400 dark:border-indigo-300',
      },
    ],
  },
  {
    id: 'smart_capture',
    title: 'Olhar no Dia a Dia',
    subtitle: 'Registre entradas e gastos em diferentes dias do mês e mantenha tudo visível.',
    categoryLabel: 'Constância',
    tiers: [
      {
        tier: 1,
        name: 'Primeiro Pulso',
        shortLabel: 'Nível I',
        description: 'Registrou movimentações em 1 a 2 dias no mês.',
        requirementLabel: '1 a 2 dias',
        iconName: 'Zap',
        themeColor: 'teal',
        accentGlow: 'from-teal-600/30 to-teal-900/10',
        bgGradient:
          'bg-gradient-to-br from-teal-50 via-white to-teal-100/70 dark:from-teal-950/40 dark:via-zinc-900 dark:to-teal-900/20',
        borderColor: 'border-teal-300 dark:border-teal-500/50',
      },
      {
        tier: 2,
        name: 'Mão Leve',
        shortLabel: 'Nível II',
        description: 'Movimentou o Pila em 3 a 5 dias diferentes no mês.',
        requirementLabel: '3 a 5 dias',
        iconName: 'Footprints',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-600/35 to-teal-900/15',
        bgGradient:
          'bg-gradient-to-br from-cyan-50 via-white to-teal-100/70 dark:from-cyan-950/45 dark:via-zinc-900 dark:to-teal-900/25',
        borderColor: 'border-cyan-300 dark:border-cyan-500/60',
      },
      {
        tier: 3,
        name: 'Fluxo Atento',
        shortLabel: 'Nível III',
        description: 'Registrou movimentações em 6 a 10 dias no mês.',
        requirementLabel: '6 a 10 dias',
        iconName: 'CalendarCheck',
        themeColor: 'blue',
        accentGlow: 'from-blue-600/35 to-blue-900/15',
        bgGradient:
          'bg-gradient-to-br from-blue-50 via-white to-blue-100/70 dark:from-blue-950/45 dark:via-zinc-900 dark:to-blue-900/25',
        borderColor: 'border-blue-300 dark:border-blue-500/60',
      },
      {
        tier: 4,
        name: 'Ritmo Constante',
        shortLabel: 'Nível IV',
        description: 'Manteve registros em 11 a 15 dias do mês.',
        requirementLabel: '11 a 15 dias',
        iconName: 'Clock',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/40 to-blue-600/20',
        bgGradient:
          'bg-gradient-to-br from-indigo-50 via-white to-blue-100/70 dark:from-indigo-950/50 dark:via-zinc-900 dark:to-blue-950/30',
        borderColor: 'border-indigo-300 dark:border-indigo-400/65',
      },
      {
        tier: 5,
        name: 'Rastreador Fiel',
        shortLabel: 'Nível V',
        description: 'Registrou lançamentos em 16 a 20 dias do mês.',
        requirementLabel: '16 a 20 dias',
        iconName: 'Target',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/45 to-fuchsia-600/25',
        bgGradient:
          'bg-gradient-to-br from-purple-50 via-white to-fuchsia-100/80 dark:from-purple-950/50 dark:via-zinc-900 dark:to-fuchsia-950/40',
        borderColor: 'border-purple-400 dark:border-purple-400/70',
      },
      {
        tier: 6,
        name: 'Vigilante Diário',
        shortLabel: 'Nível VI',
        description: 'Registrou em 21 a 25 dias do mês.',
        requirementLabel: '21 a 25 dias',
        iconName: 'Eye',
        themeColor: 'pink',
        accentGlow: 'from-pink-500/50 to-rose-600/25',
        bgGradient:
          'bg-gradient-to-br from-pink-50 via-white to-rose-100/80 dark:from-pink-950/60 dark:via-zinc-900 dark:to-rose-950/40',
        borderColor: 'border-pink-400 dark:border-pink-400/80',
      },
      {
        tier: 7,
        name: 'Radar 360°',
        shortLabel: 'Nível VII',
        description: 'Movimentações registradas em 26+ dias de um mês.',
        requirementLabel: '26+ dias no mês',
        iconName: 'Globe',
        themeColor: 'rainbow',
        accentGlow: 'from-fuchsia-500/45 via-purple-500/35 to-cyan-500/40',
        bgGradient:
          'bg-gradient-to-br from-fuchsia-50 via-white to-cyan-100/80 dark:from-fuchsia-950/60 dark:via-zinc-900 dark:to-cyan-950/60',
        borderColor: 'border-fuchsia-400 dark:border-fuchsia-300',
      },
    ],
  },
  {
    id: 'cards_control',
    title: 'Cartões & Contas em Dia',
    subtitle: 'Organize cartões de crédito, assinaturas fixas e faturas pagas sem surpresas.',
    categoryLabel: 'Controle',
    tiers: [
      {
        tier: 1,
        name: 'Carteira Aberta',
        shortLabel: 'Nível I',
        description: 'Cadastrou seu primeiro cartão, assinatura ou fatura paga.',
        requirementLabel: '1 marco',
        iconName: 'CreditCard',
        themeColor: 'slate',
        accentGlow: 'from-slate-500/30 to-zinc-700/20',
        bgGradient:
          'bg-gradient-to-br from-zinc-100 via-white to-slate-100 dark:from-zinc-800 dark:via-zinc-900 dark:to-slate-900',
        borderColor: 'border-zinc-300 dark:border-zinc-500/60',
      },
      {
        tier: 2,
        name: 'Contas Mapeadas',
        shortLabel: 'Nível II',
        description: 'Alcançou 2 marcos entre cartões, contas fixas e faturas quitadas.',
        requirementLabel: '2 marcos',
        iconName: 'Repeat',
        themeColor: 'blue',
        accentGlow: 'from-blue-600/35 to-indigo-700/20',
        bgGradient:
          'bg-gradient-to-br from-blue-50 via-white to-indigo-100/70 dark:from-blue-950/45 dark:via-zinc-900 dark:to-indigo-950/30',
        borderColor: 'border-blue-300 dark:border-blue-500/60',
      },
      {
        tier: 3,
        name: 'Fatura Domada',
        shortLabel: 'Nível III',
        description: 'Alcançou 4 marcos de organização de cartões e contas.',
        requirementLabel: '4 marcos',
        iconName: 'Shield',
        themeColor: 'teal',
        accentGlow: 'from-teal-500/40 to-cyan-600/20',
        bgGradient:
          'bg-gradient-to-br from-teal-50 via-white to-cyan-100/70 dark:from-teal-950/50 dark:via-zinc-900 dark:to-cyan-950/30',
        borderColor: 'border-teal-300 dark:border-teal-400/65',
      },
      {
        tier: 4,
        name: 'Sem Susto no Vencimento',
        shortLabel: 'Nível IV',
        description: 'Alcançou 7 marcos entre cartões, recorrências e faturas pagas.',
        requirementLabel: '7 marcos',
        iconName: 'Check',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/40 to-blue-600/25',
        bgGradient:
          'bg-gradient-to-br from-cyan-50 via-white to-blue-100/80 dark:from-cyan-950/50 dark:via-zinc-900 dark:to-blue-950/40',
        borderColor: 'border-cyan-400 dark:border-cyan-400/70',
      },
      {
        tier: 5,
        name: 'Mestre das Recorrências',
        shortLabel: 'Nível V',
        description: 'Alcançou 12 marcos de controle de cartões e assinaturas.',
        requirementLabel: '12 marcos',
        iconName: 'Sliders',
        themeColor: 'fuchsia',
        accentGlow: 'from-fuchsia-500/45 to-purple-600/25',
        bgGradient:
          'bg-gradient-to-br from-fuchsia-50 via-white to-purple-100/80 dark:from-fuchsia-950/50 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-fuchsia-400 dark:border-fuchsia-400/75',
      },
      {
        tier: 6,
        name: 'Carteira Blindada',
        shortLabel: 'Nível VI',
        description: 'Alcançou 20 marcos de controle financeiro recorrente.',
        requirementLabel: '20 marcos',
        iconName: 'Award',
        themeColor: 'amber',
        accentGlow: 'from-amber-500/50 to-orange-600/30',
        bgGradient:
          'bg-gradient-to-br from-amber-50 via-white to-orange-100/80 dark:from-amber-950/60 dark:via-zinc-900 dark:to-orange-950/40',
        borderColor: 'border-amber-400 dark:border-amber-300/80',
      },
      {
        tier: 7,
        name: 'Black Card Pila',
        shortLabel: 'Nível VII',
        description: 'Superou 35 marcos de cartões, assinaturas e faturas quitadas.',
        requirementLabel: '35+ marcos',
        iconName: 'Crown',
        themeColor: 'rainbow',
        accentGlow: 'from-purple-500/40 via-cyan-400/35 to-white/40',
        bgGradient:
          'bg-gradient-to-br from-purple-50 via-white to-zinc-100 dark:from-purple-950/60 dark:via-zinc-900 dark:to-white/10',
        borderColor: 'border-purple-400 dark:border-purple-300',
      },
    ],
  },
  {
    id: 'positive_balance',
    title: 'Mês no Azul',
    subtitle: 'Feche o mês com saldo positivo e construa liberdade para os próximos passos.',
    categoryLabel: 'Equilíbrio',
    tiers: [
      {
        tier: 1,
        name: 'Primeiro Fôlego',
        shortLabel: 'Nível I',
        description: 'Fechou um mês com saldo positivo de pelo menos R$ 100.',
        requirementLabel: '+ R$ 100 de saldo',
        iconName: 'Sprout',
        themeColor: 'zinc',
        accentGlow: 'from-zinc-400/30 to-zinc-800/15',
        bgGradient:
          'bg-gradient-to-br from-zinc-100 via-white to-zinc-200/70 dark:from-white/[0.08] dark:via-zinc-900 dark:to-zinc-900/40',
        borderColor: 'border-zinc-300 dark:border-white/25',
      },
      {
        tier: 2,
        name: 'Folga Tranquila',
        shortLabel: 'Nível II',
        description: 'Fechou o mês com saldo positivo de pelo menos R$ 500.',
        requirementLabel: '+ R$ 500 de saldo',
        iconName: 'Shield',
        themeColor: 'teal',
        accentGlow: 'from-teal-600/35 to-cyan-900/15',
        bgGradient:
          'bg-gradient-to-br from-teal-50 via-white to-cyan-100/70 dark:from-teal-950/45 dark:via-zinc-900 dark:to-cyan-900/25',
        borderColor: 'border-teal-300 dark:border-teal-500/60',
      },
      {
        tier: 3,
        name: 'Escudo Verde',
        shortLabel: 'Nível III',
        description: 'Fechou o mês com sobra de R$ 1.500 ou mais.',
        requirementLabel: '+ R$ 1.500 de saldo',
        iconName: 'Castle',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/40 to-blue-600/20',
        bgGradient:
          'bg-gradient-to-br from-cyan-50 via-white to-blue-100/70 dark:from-cyan-950/50 dark:via-zinc-900 dark:to-blue-950/30',
        borderColor: 'border-cyan-300 dark:border-cyan-400/65',
      },
      {
        tier: 4,
        name: 'Fortaleza do Saldo',
        shortLabel: 'Nível IV',
        description: 'Fechou o mês com mais de R$ 3.000 livres.',
        requirementLabel: '+ R$ 3.000 de saldo',
        iconName: 'Gem',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/45 to-purple-600/25',
        bgGradient:
          'bg-gradient-to-br from-indigo-50 via-white to-purple-100/80 dark:from-indigo-950/50 dark:via-zinc-900 dark:to-purple-950/40',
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
        bgGradient:
          'bg-gradient-to-br from-amber-50 via-white to-yellow-100/80 dark:from-amber-950/60 dark:via-zinc-900 dark:to-yellow-950/40',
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
        bgGradient:
          'bg-gradient-to-br from-purple-50 via-white to-fuchsia-100/80 dark:from-purple-950/60 dark:via-zinc-900 dark:to-fuchsia-950/40',
        borderColor: 'border-purple-400 dark:border-purple-300/80',
      },
      {
        tier: 7,
        name: 'Arca Infinita',
        shortLabel: 'Nível VII',
        description: 'Atingiu mais de R$ 50.000 de saldo positivo livre no mês.',
        requirementLabel: '+ R$ 50.000 de saldo',
        iconName: 'Award',
        themeColor: 'rainbow',
        accentGlow: 'from-white/40 via-amber-400/35 to-purple-500/40',
        bgGradient:
          'bg-gradient-to-br from-zinc-100 via-white to-purple-100/80 dark:from-white/10 dark:via-zinc-900 dark:to-purple-950/60',
        borderColor: 'border-zinc-400 dark:border-white/50',
      },
    ],
  },
  {
    id: 'app_usage_time',
    title: 'Tempo de Casa Pila',
    subtitle: 'Comprova sua constância organizando sua rotina e dinheiro no Pila.',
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
        bgGradient:
          'bg-gradient-to-br from-zinc-100 via-white to-slate-100 dark:from-zinc-800 dark:via-zinc-900 dark:to-slate-900',
        borderColor: 'border-zinc-300 dark:border-zinc-500/60',
      },
      {
        tier: 2,
        name: 'Veterano da Casa',
        shortLabel: '3 Meses',
        description: 'Completou 3 meses no controle da sua rotina.',
        requirementLabel: '3 meses de uso',
        iconName: 'Medal',
        themeColor: 'amber',
        accentGlow: 'from-amber-600/35 to-orange-700/20',
        bgGradient:
          'bg-gradient-to-br from-amber-50 via-white to-orange-100/70 dark:from-amber-950/45 dark:via-zinc-900 dark:to-orange-950/30',
        borderColor: 'border-amber-300 dark:border-amber-500/60',
      },
      {
        tier: 3,
        name: 'Ritmo Semestral',
        shortLabel: '6 Meses',
        description: 'Meio ano mantendo cada mês nos trilhos.',
        requirementLabel: '6 meses de uso',
        iconName: 'Award',
        themeColor: 'zinc',
        accentGlow: 'from-zinc-400/40 to-slate-600/20',
        bgGradient:
          'bg-gradient-to-br from-zinc-100 via-white to-slate-100 dark:from-white/[0.08] dark:via-zinc-900 dark:to-slate-900/40',
        borderColor: 'border-zinc-300 dark:border-white/30',
      },
      {
        tier: 4,
        name: 'Guardião do Cofre',
        shortLabel: '1 Ano',
        description: '1 ano inteiro construindo tranquilidade.',
        requirementLabel: '1 ano de uso',
        iconName: 'Shield',
        themeColor: 'cyan',
        accentGlow: 'from-cyan-500/40 to-blue-600/25',
        bgGradient:
          'bg-gradient-to-br from-cyan-50 via-white to-blue-100/80 dark:from-cyan-950/50 dark:via-zinc-900 dark:to-blue-950/40',
        borderColor: 'border-cyan-400 dark:border-cyan-400/70',
      },
      {
        tier: 5,
        name: 'Companheiro Fiel',
        shortLabel: '2 Anos',
        description: '2 anos organizando hábitos, agenda e dinheiro.',
        requirementLabel: '2 anos de uso',
        iconName: 'Flame',
        themeColor: 'indigo',
        accentGlow: 'from-indigo-500/45 to-purple-600/25',
        bgGradient:
          'bg-gradient-to-br from-indigo-50 via-white to-purple-100/80 dark:from-indigo-950/50 dark:via-zinc-900 dark:to-purple-950/40',
        borderColor: 'border-indigo-400 dark:border-indigo-400/75',
      },
      {
        tier: 6,
        name: 'Legado Pila',
        shortLabel: '5 Anos',
        description: '5 anos de planejamento inabalável.',
        requirementLabel: '5 anos de uso',
        iconName: 'ShieldCheck',
        themeColor: 'purple',
        accentGlow: 'from-purple-500/50 to-pink-600/30',
        bgGradient:
          'bg-gradient-to-br from-purple-50 via-white to-pink-100/80 dark:from-purple-950/60 dark:via-zinc-900 dark:to-pink-950/40',
        borderColor: 'border-purple-400 dark:border-purple-300/80',
      },
      {
        tier: 7,
        name: 'Imortal Pila',
        shortLabel: '10+ Anos',
        description: 'Uma década usando o Pila todos os meses.',
        requirementLabel: '10+ anos de uso',
        iconName: 'Crown',
        themeColor: 'rainbow',
        accentGlow: 'from-white/40 via-cyan-400/35 to-purple-500/40',
        bgGradient:
          'bg-gradient-to-br from-zinc-100 via-white to-purple-100/80 dark:from-white/10 dark:via-zinc-900 dark:to-purple-950/60',
        borderColor: 'border-zinc-400 dark:border-white/50',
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
        bgGradient:
          'bg-gradient-to-br from-amber-50 via-purple-50 to-zinc-100 dark:from-amber-950/80 dark:via-purple-950/60 dark:to-zinc-900/80',
        borderColor:
          'border-amber-400 dark:border-amber-300 ring-2 ring-purple-500/30 dark:ring-purple-500/50',
      },
    ],
  },
];

const ACTIVE_BADGE_IDS = new Set<string>(BADGE_DEFINITIONS.map((b) => b.id));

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

export function getCofrinhoTier(totalAccumulated: number): number {
  if (totalAccumulated >= 50000) return 7;
  if (totalAccumulated >= 15000) return 6;
  if (totalAccumulated >= 5000) return 5;
  if (totalAccumulated >= 2500) return 4;
  if (totalAccumulated >= 1000) return 3;
  if (totalAccumulated >= 250) return 2;
  if (totalAccumulated >= 50) return 1;
  return 0;
}

export function getHabitDisciplineTier(checkinsCount: number): number {
  if (checkinsCount >= 250) return 7;
  if (checkinsCount >= 120) return 6;
  if (checkinsCount >= 60) return 5;
  if (checkinsCount >= 30) return 4;
  if (checkinsCount >= 15) return 3;
  if (checkinsCount >= 5) return 2;
  if (checkinsCount >= 1) return 1;
  return 0;
}

export function getAgendaPlannerTier(completedAppointments: number): number {
  if (completedAppointments >= 100) return 7;
  if (completedAppointments >= 60) return 6;
  if (completedAppointments >= 30) return 5;
  if (completedAppointments >= 15) return 4;
  if (completedAppointments >= 7) return 3;
  if (completedAppointments >= 3) return 2;
  if (completedAppointments >= 1) return 1;
  return 0;
}

/**
 * Counts distinct days that had expenses, cofrinho deposits, or income entries registered in a month
 */
export function countDistinctActiveMovementDays(monthData: MonthData): number {
  const distinctDays = new Set<string>();
  const recordDay = (entry: { id: string; kind?: string; date?: string; createdAt?: number }) => {
    if (entry.kind === 'refund') return;
    if (entry.date) {
      distinctDays.add(entry.date.split('T')[0]);
    } else if (entry.createdAt) {
      distinctDays.add(new Date(entry.createdAt).toISOString().split('T')[0]);
    } else {
      distinctDays.add(`entry-${entry.id}`);
    }
  };

  for (const inc of monthData.incomes || []) {
    recordDay(inc);
  }
  for (const exp of monthData.directExpenses || []) {
    recordDay(exp);
  }
  for (const cat of monthData.categories || []) {
    for (const exp of cat.expenses || []) {
      recordDay(exp);
    }
  }
  return distinctDays.size;
}

export function getSmartCaptureTier(daysCount: number): number {
  if (daysCount >= 26) return 7;
  if (daysCount >= 21) return 6;
  if (daysCount >= 16) return 5;
  if (daysCount >= 11) return 4;
  if (daysCount >= 6) return 3;
  if (daysCount >= 3) return 2;
  if (daysCount >= 1) return 1;
  return 0;
}

export function getCardsControlTier(milestonesCount: number): number {
  if (milestonesCount >= 35) return 7;
  if (milestonesCount >= 20) return 6;
  if (milestonesCount >= 12) return 5;
  if (milestonesCount >= 7) return 4;
  if (milestonesCount >= 4) return 3;
  if (milestonesCount >= 2) return 2;
  if (milestonesCount >= 1) return 1;
  return 0;
}

export function getPositiveBalanceTier(remaining: number): number {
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
 * Returns distinct emoji icon for every badge and tier.
 */
export function getBadgeTierIcon(badgeId: string, tier: number): string {
  if (tier <= 0) return '🔒';
  switch (badgeId) {
    case 'cofrinho_builder': {
      const icons = ['🪙', '🐷', '🛡️', '🏦', '💎', '🏛️', '👑'];
      return icons[tier - 1] || '🐷';
    }
    case 'habit_discipline': {
      const icons = ['✅', '🔥', '⚡', '🌱', '🛡️', '🏅', '👑'];
      return icons[tier - 1] || '🔥';
    }
    case 'agenda_planner': {
      const icons = ['📅', '⏰', '🗓️', '✨', '🎯', '🏆', '⏳'];
      return icons[tier - 1] || '📅';
    }
    case 'smart_capture': {
      const icons = ['⚡', '👣', '📆', '⏱️', '🎯', '👁️', '🌐'];
      return icons[tier - 1] || '⚡';
    }
    case 'cards_control': {
      const icons = ['💳', '🔁', '🛡️', '✅', '🎛️', '🏅', '🖤'];
      return icons[tier - 1] || '💳';
    }
    case 'positive_balance': {
      const icons = ['🌱', '🛡️', '🏰', '💎', '🏛️', '👑', '✨'];
      return icons[tier - 1] || '🏦';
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

export function calculateUsageMonths(
  createdAtISO: string,
  referenceDate: Date = new Date()
): number {
  const created = new Date(createdAtISO);
  if (isNaN(created.getTime())) return 1;

  const yearsDiff = referenceDate.getFullYear() - created.getFullYear();
  const monthsDiff = referenceDate.getMonth() - created.getMonth();
  const daysDiff = referenceDate.getDate() - created.getDate();

  let totalMonths = yearsDiff * 12 + monthsDiff;
  if (daysDiff < 0) {
    totalMonths = Math.max(0, totalMonths - 1);
  }

  return Math.max(0, totalMonths);
}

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
 * Evaluates holistic Pila badges across Cofrinhos, Rotina, Agenda, Cartões, Saldo, Tempo de Casa, and Creator.
 * Prunes any legacy badge keys from older versions so unlocked counts stay accurate.
 */
export function evaluateAllBadges(
  profile: UserProfile,
  appData: AppData,
  currentEvaluationDate: Date = new Date()
): Record<string, UnlockedBadgeState> {
  const updatedBadges: Record<string, UnlockedBadgeState> = {};

  for (const [id, state] of Object.entries(profile.unlockedBadges || {})) {
    if (ACTIVE_BADGE_IDS.has(id) && state) {
      updatedBadges[id] = state;
    }
  }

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

    if (!badgeState.tierHistory[tier]) {
      badgeState.tierHistory[tier] = dateLabel;
    }

    if (tier > badgeState.highestTier) {
      badgeState.highestTier = tier;
      badgeState.unlockedAt = dateLabel;
    }
  };

  const todayLabel = currentEvaluationDate.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // 1. Scan all historical months
  const monthsList = Object.values(appData.months || {}).sort(
    (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month)
  );
  const cofrinhoNamesSeen = new Set<string>();

  for (const monthData of monthsList) {
    const summary = calculateMonthSummary(monthData);
    const dateLabel = formatMonthYearLabel(monthData.month, monthData.year);

    // Collect distinct cofrinho names up to this month
    for (const cat of monthData.categories || []) {
      if (cat.kind === 'goal') {
        cofrinhoNamesSeen.add(cat.name.trim());
      }
    }

    // Cofrinhos cumulative total at this month
    let cumulativeCofrinhosAtMonth = 0;
    for (const name of cofrinhoNamesSeen) {
      cumulativeCofrinhosAtMonth += calculateCumulativeGoalSaved(
        appData.months || {},
        name,
        monthData.month,
        monthData.year
      );
    }
    const cofrinhoTier = getCofrinhoTier(cumulativeCofrinhosAtMonth);
    if (cofrinhoTier > 0) {
      for (let t = 1; t <= cofrinhoTier; t++) {
        registerTier('cofrinho_builder', t, dateLabel);
      }
    }

    // Smart Capture / Active Movement Days
    const activeDays = countDistinctActiveMovementDays(monthData);
    const captureTier = getSmartCaptureTier(activeDays);
    if (captureTier > 0) {
      for (let t = 1; t <= captureTier; t++) {
        registerTier('smart_capture', t, dateLabel);
      }
    }

    // Positive Monthly Balance
    const balanceTier = getPositiveBalanceTier(summary.totalRemaining);
    if (balanceTier > 0) {
      for (let t = 1; t <= balanceTier; t++) {
        registerTier('positive_balance', t, dateLabel);
      }
    }
  }

  // 2. Habit Discipline (total check-ins across active/archived habits)
  const totalHabitCheckins = (appData.habits || []).reduce(
    (sum, h) => sum + (h.completedDates?.length || 0),
    0
  );
  const habitTier = getHabitDisciplineTier(totalHabitCheckins);
  if (habitTier > 0) {
    for (let t = 1; t <= habitTier; t++) {
      registerTier('habit_discipline', t, todayLabel);
    }
  }

  // 3. Agenda Planner (completed appointments)
  const completedAppointments = (appData.appointments || []).filter((a) => a.done).length;
  const agendaTier = getAgendaPlannerTier(completedAppointments);
  if (agendaTier > 0) {
    for (let t = 1; t <= agendaTier; t++) {
      registerTier('agenda_planner', t, todayLabel);
    }
  }

  // 4. Cards & Recurring Control (active cards + active templates + paid invoices)
  const activeCardsCount = (appData.creditCards || []).filter((c) => !c.archived).length;
  const activeRecurringCount = (appData.recurringTemplates || []).filter((t) => t.active).length;
  const paidInvoicesCount = Object.values(appData.paidInvoices || {}).filter(Boolean).length;
  const cardsControlTier = getCardsControlTier(
    activeCardsCount + activeRecurringCount + paidInvoicesCount
  );
  if (cardsControlTier > 0) {
    for (let t = 1; t <= cardsControlTier; t++) {
      registerTier('cards_control', t, todayLabel);
    }
  }

  // 5. Creator Special Badge (@nevascaaw ONLY)
  if (isCreatorUsername(profile.username)) {
    registerTier('creator_special', 1, todayLabel);
  } else {
    delete updatedBadges['creator_special'];
  }

  // 6. App usage time
  let earliestTimestamp = profile.createdAt ? new Date(profile.createdAt).getTime() : Date.now();
  for (const [mKey, mData] of Object.entries(appData.months || {})) {
    if (
      (mData.income || 0) > 0 ||
      (mData.incomes || []).length > 0 ||
      (mData.directExpenses || []).length > 0 ||
      (mData.categories || []).some((c) => (c.expenses || []).length > 0)
    ) {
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
    for (let t = 1; t <= usageTier; t++) {
      registerTier('app_usage_time', t, todayLabel);
    }
  }

  return updatedBadges;
}

/**
 * ============================================================================
 * CONFIGURAÇÃO VISUAL & LOGOS DO APLICATIVO (Pila)
 * ============================================================================
 * 
 * Identidade visual centralizada do aplicativo Pila.
 * ============================================================================
 */

import { APP_VERSION, APP_VERSION_LABEL, APP_VERSION_FULL } from './version';

export const BRANDING_CONFIG = {
  // Nome oficial exibido para acessibilidade (leitores de tela) e metadados
  appName: 'Pila',

  // Slogan / Descrição
  tagline: 'Controle financeiro pessoal',

  headerLogoUrl: '',

  splashLogoUrl: '',

  // Caminho legado para compatibilidade
  logoUrl: '',

  // Iniciais para fallback caso nenhuma imagem seja informada
  initials: 'PL',

  // Versão atual do aplicativo
  version: APP_VERSION,
  versionLabel: APP_VERSION_LABEL,
  versionFull: APP_VERSION_FULL,

  // Ícone padrão do sistema
  iconUrl: '/icon.svg',
};

export { APP_VERSION, APP_VERSION_LABEL, APP_VERSION_FULL } from './version';


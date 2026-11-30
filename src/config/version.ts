/**
 * ============================================================================
 * CONFIGURAÇÃO DA VERSÃO DO APP (Pila)
 * ============================================================================
 * 
 * Para alterar a versão exibida em todo o aplicativo, basta alterar o valor
 * da constante APP_VERSION abaixo:
 * 
 * Exemplo: '1.2.4', '1.2.5', '2.0.0', etc.
 * 
 * Este valor atualiza automaticamente em todos os locais:
 * - Na tela de carregamento inicial (Splash Screen): exibe "v1.2.4"
 * - No menu de Configurações (Ajustes & Backup): exibe "Pila v1.2.4"
 * ============================================================================
 */

export const APP_VERSION = '1.0.0';

/** Rótulo formatado (ex: "v1.0.0") */
export const APP_VERSION_LABEL = `v${APP_VERSION}`;

/** Rótulo completo com nome do app (ex: "Pila v1.0.0") */
export const APP_VERSION_FULL = `Pila ${APP_VERSION_LABEL}`;

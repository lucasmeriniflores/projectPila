# Pila - Controle Financeiro Pessoal

<p align="center">
  <img src="public/icon.svg" alt="Pila Mascote" width="96" />
</p>

<p align="center">
  <strong>Controle financeiro mensal pessoal, minimalista, offline-first e com dados 100% seus.</strong><br>
  Pensado de ponta a ponta para uso ágil no celular e no navegador.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Vers%C3%A3o-1.0.0-10B981?style=flat-square" alt="Versão 1.0.0" />
  <img src="https://img.shields.io/badge/PWA-Pronto_para_Instalar-black?style=flat-square" alt="PWA Ready" />
  <img src="https://img.shields.io/badge/Armazenamento-100%25_Local-zinc?style=flat-square" alt="Local First" />
</p>

---

## Sobre o Pila

O **Pila** (antigo SemPila) nasceu com um propósito direto: substituir planilhas complexas, cadastros obrigatórios e aplicativos cheios de anúncios por uma experiência rápida, limpa e com personalidade própria.

A ideia central combina **orçamento por envelopes digitais**, **metas em cofrinhos** e o **Pila — seu mascote interativo**:
1. Você registra sua **Renda do Mês** (salário, Pix, freelas ou entradas recorrentes).
2. Separa o dinheiro em **Categorias (Caixinhas)** com limites mensais ou **Cofrinhos (Metas acumulativas)**.
3. Acompanha automaticamente o **Total Separado**, o **Dinheiro Livre** e o que já foi gasto ou guardado no dia a dia.

---

## Principais Funcionalidades (v1.0.0)

- **Mascote Pila Vivo e Expressivo**:
  - Acompanha seu humor financeiro em tempo real (feliz quando no azul, preocupado quando o dinheiro livre fica negativo, cochilando em dias sem gastos no calendário e reagindo conforme o peso dos valores digitados).
- **Orçamento, Cofrinhos & Parcelamento / Recorrência**:
  - Categorias de limite mensal e **Cofrinhos** com saldo acumulado ao longo dos meses.
  - Suporte a compras parceladas distribuídas automaticamente pelos meses futuros e lançamentos fixos mensais gerenciáveis.
- **Calendário Financeiro Separado**:
  - Visualize entradas, gastos reais e aportes guardados em cofrinhos de forma independente, sem confundir investimento com despesa.
- **Perfil Evolutivo & Conquistas**:
  - Banner de capa que **evolui visualmente** em 5 estágios conforme você desbloqueia insígnias e sobe de nível, acompanhado de recordes históricos e gráfico de evolução dos últimos meses.
- **Chat com o Pila IA (Interface estilo ChatGPT)**:
  - Alterne entre o app e o **Pila IA** clicando no ícone do Pila no cabeçalho.
  - Envie uma **print do extrato bancário** (ou descreva gastos por texto): o Pila identifica compras, Pix e entradas, associa às suas categorias existentes ou sugere novas categorias, e **sempre pede sua confirmação** antes de lançar no orçamento.
- **Privacidade, Backup & Modo Claro/Escuro**:
  - Dados financeiros armazenados localmente no seu navegador via `localStorage`, modo privacidade com gesto rápido na barra inferior (`Segure e arraste`) para ocultar valores (`R$ ••••`), backup JSON completo e exportação em planilha `.xlsx`.

### Configurar `GEMINI_API_KEY` (para ativar o Pila IA)

- **No AI Studio**: abra **Settings > Secrets**, crie um segredo com o nome `GEMINI_API_KEY` e cole sua chave gratuita gerada em `aistudio.google.com/apikey`.
- **No Netlify**: vá em **Site configuration > Environment variables > Add a variable**, use a chave `GEMINI_API_KEY` com o valor da sua API key e faça um novo deploy (**Trigger deploy**).

---

## Tecnologias Utilizadas

- **[React 19](https://react.dev/)** + **[TypeScript](https://www.typescriptlang.org/)**
- **[Tailwind CSS v4](https://tailwindcss.com/)** com suporte nativo a temas **Claro** e **Escuro**
- **[Vite](https://vitejs.dev/)** + **[Vite PWA](https://vite-pwa-org.netlify.app/)**
- **[Motion](https://motion.dev/)** & **[GSAP](https://gsap.com/)** para animações fluidas e splash screen
- **[Express](https://expressjs.com/)** para servir a aplicação

---

## Autor

Desenvolvido por **[@nevascaaw](https://www.instagram.com/nevascaaw/)**

<p align="center">
  <sub>Pila v1.0.0 • Controle financeiro pessoal simples, rápido e 100% seu.</sub>
</p>

// BETA-5: a versão da SPA (a do package.json, gravada no build pelo vite.config.ts), para cada relato de testador
// dizer em qual versão aconteceu.
declare const __APP_VERSION__: string;

export const APP_NAME = 'BudgetPlus';
export const APP_VERSION: string = __APP_VERSION__;

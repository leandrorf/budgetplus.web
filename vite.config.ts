import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BETA-5: a versão vem do package.json e entra no código no build. Não é configuração de ambiente (ADR-0001): é da
// própria imagem, a mesma em local, no CI e em produção. O release.yml confere que a tag é igual a ela.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 5173,
    strictPort: true,
  },
  // As bibliotecas em arquivos proprios: mudam pouco entre versoes e ficam no cache do navegador; o codigo do app
  // (que muda a cada versao) fica pequeno. As telas ja vem separadas pelo lazy() do App.tsx.
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'mui', test: /node_modules[\\/](@mui|@emotion|@popperjs|react-transition-group)[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
});

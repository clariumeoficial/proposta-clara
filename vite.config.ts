import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({ plugins: [react(), VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Proposta Clara', short_name: 'Proposta Clara', start_url: '/', display: 'standalone', theme_color: '#102c3c', background_color: '#f3f7f8', description: 'Propostas profissionais para autônomos e prestadores de serviço.', icons: [] } })] });

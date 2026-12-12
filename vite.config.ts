import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({ plugins: [react(), VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Proposta Clara', short_name: 'Proposta Clara', start_url: '/', display: 'standalone', theme_color: '#0F172A', background_color: '#F8FAFC', lang: 'pt-BR', description: 'Editor local para criar propostas profissionais e organizar serviços.', icons: [{ src: '/icon-192.svg', sizes: '192x192', type: 'image/svg+xml' }, { src: '/icon-512.svg', sizes: '512x512', type: 'image/svg+xml' }] } })] });

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base './' lets the built files run from any folder, such as Back4App web hosting.
export default defineConfig({ plugins: [react()], base: './', server: { port: 5199 } });

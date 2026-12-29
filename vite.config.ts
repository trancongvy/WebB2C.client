import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// API .NET chạy ở cổng 5391; Vite chuyển tiếp /api và /uploads để tránh CORS khi phát triển.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5390,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:5391',
      '/uploads': 'http://localhost:5391',
    },
  },
});

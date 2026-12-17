import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { host: true },    // 开发服务器：手机可访问（D12）
  preview: { host: true },   // 打包预览服务器：手机也能访问（D14）
})
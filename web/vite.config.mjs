import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  plugins:[vue()],base:'./',
  build:{modulePreload:false,assetsInlineLimit:4000000,chunkSizeWarningLimit:6500,
    rollupOptions:{output:{inlineDynamicImports:true}}}
})

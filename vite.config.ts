import {defineConfig} from 'vite'
import tailwind from '@tailwindcss/vite'

export default defineConfig({
  plugins:[tailwind()],
  build:{
    rollupOptions:{
      output:{
        manualChunks(id){
          if(id.includes('/node_modules/dexie/'))return 'indexeddb'
          if(id.includes('/node_modules/zod/'))return 'validation'
        }
      }
    }
  }
})

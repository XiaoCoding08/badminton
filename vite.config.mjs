import {spriteAssets} from './scripts/sprite-assets.mjs'
import {defineConfig} from 'vite'
import {createRequire} from 'node:module'
export default defineConfig({
  plugins:[spriteAssets(),{name:'shuttle-rooms',configureServer(vite){
    if(vite.httpServer)createRequire(import.meta.url)('./server/server.cjs').attach(vite.httpServer)
  }}]
})

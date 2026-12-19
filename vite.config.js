import { readFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const credits = ['@fontsource/jersey-10', '@fontsource/silkscreen', '@fontsource-variable/dm-sans', 'pixelarticons']
  .map(name => name + '\n' + readFileSync(new URL(`./node_modules/${name}/LICENSE`, import.meta.url), 'utf8'))
  .join('\n\n')

export default defineConfig({
  base: './',
  plugins: [
    viteSingleFile(),
    {
      name: 'art-licenses',
      transformIndexHtml: html => html.replace('</body>', `<script type="text/plain" id="licenses">${credits}</script></body>`),
    },
  ],
  server: { allowedHosts: [hostname(), '.ts.net'] },
  preview: { allowedHosts: [hostname(), '.ts.net'] },
})

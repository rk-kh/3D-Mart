import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative asset paths: the same build works at a site root (Vercel, Netlify) or in a sub-folder (GitHub Pages).
  // The app uses #/hash routes, so no server rewrite rules are needed either.
  base: './',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // React is needed by every page, so it gets its own small file. three.js and React Three Fiber only
          // load when the 3D store opens, and keeping them in their own file lets browsers cache them.
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 2 },
            { name: 'three', test: /node_modules[\\/](three|@react-three)[\\/]/, priority: 1 },
          ],
        },
      },
    },
    // The 3D engine is large by nature. It is loaded only when the 3D store opens, so the landing page stays small.
    chunkSizeWarningLimit: 1000,
  },
})

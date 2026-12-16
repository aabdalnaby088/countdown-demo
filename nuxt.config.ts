// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  app: {
    head: {
      title: 'Session-timeout drift demo',
      htmlAttrs: { lang: 'en' },
      meta: [
        {
          name: 'description',
          content:
            'Why a setInterval countdown drifts when the browser throttles timers, and how to fix it by reading the clock.',
        },
      ],
    },
  },

  // The page has no server data, so render it once at build time and serve it
  // as static HTML from the CDN (Vercel picks the right Nitro preset automatically).
  routeRules: {
    '/': { prerender: true },
  },
})

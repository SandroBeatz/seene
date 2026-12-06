// https://nuxt.com/docs/api/configuration/nuxt-config

// Production runs on Cloudflare Workers (built with NITRO_PRESET=cloudflare_module,
// see wrangler.jsonc); staging runs on Vercel with the preset Vercel picks.
const onCloudflare = process.env.NITRO_PRESET?.replace('-', '_') === 'cloudflare_module'

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    'nuxt-i18n-micro',
    '@pinia/nuxt',
    '@pinia/colada-nuxt',
    '@nuxt/content'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  colorMode: {
    preference: 'light',
    fallback: 'light',
    storageKey: 'seene-color-mode',
    classSuffix: ''
  },

  ui: {
    theme: {
      colors: ['primary', 'secondary', 'success', 'info', 'warning', 'error']
    }
  },

  runtimeConfig: {
    supabaseUrl: '',
    supabaseServiceRoleKey: '',
    phoneVerificationTokenSecret: '',
    // Vercel sends it as the bearer token of its cron requests.
    cronSecret: process.env.CRON_SECRET ?? '',
    // Return the one-time code in the API response (NUXT_OTP_EXPOSE_CODE=true).
    // Only for test environments while no message provider is wired.
    otpExposeCode: false,
    public: {
      dashboardUrl: import.meta.env.NUXT_PUBLIC_DASHBOARD_URL || 'https://master-seene.vercel.app',
      // Store pages of the master app; empty until it is published, then the
      // download buttons lead to the founders form instead.
      // Absolute site address for link previews (og:image). Prerendered pages
      // have no request address, so it is fixed at build: NUXT_PUBLIC_SITE_URL,
      // or the project's address on Vercel.
      siteUrl:
        import.meta.env.NUXT_PUBLIC_SITE_URL ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL
          ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
          : ''),
      appStoreUrl: '',
      googlePlayUrl: ''
    }
  },

  routeRules: {
    '/': { prerender: true },
    // Legal pages read @nuxt/content, whose SQLite database does not start in
    // the Vercel function (the content API answers 500 and the page renders
    // empty). Built at deploy time, they need no database at runtime.
    '/privacy': { prerender: true },
    '/terms': { prerender: true },
    '/ru/privacy': { prerender: true },
    '/ru/terms': { prerender: true },
    '/fr/privacy': { prerender: true },
    '/fr/terms': { prerender: true }
  },

  compatibilityDate: '2025-01-15',

  nitro: {
    prerender: {
      ignore: [/^\/(fr|ru)\/(en|fr|ru)(\/|$)/]
    },
    ...(onCloudflare && {
      cloudflare: {
        // Merges wrangler.jsonc into .output/server/wrangler.json, which
        // `wrangler deploy` picks up.
        deployConfig: true,
        nodeCompat: true
      },
      // Cron Trigger in wrangler.jsonc must use the same pattern.
      experimental: { tasks: true },
      scheduledTasks: { '0 4 * * *': ['accounts:purge'] }
    })
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  i18n: {
    locales: [
      { code: 'en', iso: 'en-US', dir: 'ltr' },
      { code: 'fr', iso: 'fr-FR', dir: 'ltr' },
      { code: 'ru', iso: 'ru-RU', dir: 'ltr' }
    ],
    defaultLocale: 'en',
    translationDir: 'locales',
    // The booking link page (/c/[token]) shows the master's card and the time
    // step, so it reads the master page's translations.
    routesLocaleLinks: { 'c-token': 'username' },
    meta: true,
    // Locale is owned explicitly: the master's configured language on
    // `/[username]` pages (see `app/middleware/master-locale.ts`) and the URL
    // prefix everywhere else. The module's browser-`Accept-Language` detection
    // and automatic redirects fight that authority and produced an infinite
    // redirect loop on devices whose browser language differed from the
    // master's (ERR_TOO_MANY_REDIRECTS, reproducible on mobile). Keep both off.
    autoDetectLanguage: false,
    redirects: false
  }
})

import { purgeDueAccounts } from '../../utils/accountPurge'

/** Daily on Cloudflare (Cron Trigger, see `scheduledTasks` in nuxt.config.ts). */
export default defineTask({
  meta: {
    name: 'accounts:purge',
    description: 'Delete the accounts whose 30 days to change their mind have passed'
  },
  async run() {
    const result = await purgeDueAccounts(useServiceSupabase())
    if (result.failed > 0) {
      throw new Error(`${result.failed} of ${result.total} purges failed`)
    }
    return { result }
  }
})

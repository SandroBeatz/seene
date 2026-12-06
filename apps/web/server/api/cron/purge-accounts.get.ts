import { purgeDueAccounts } from '../../utils/accountPurge'

/** Daily on Vercel (vercel.json): deletes the accounts whose 30 days have passed. */
export default defineEventHandler(async (event) => {
  const { cronSecret } = useRuntimeConfig(event)
  if (!cronSecret || getHeader(event, 'authorization') !== `Bearer ${cronSecret}`) {
    throw createError({ statusCode: 401, message: 'Unauthorized' })
  }

  let result
  try {
    result = await purgeDueAccounts(useServiceSupabase())
  } catch (error) {
    throw createError({ statusCode: 500, message: (error as Error).message })
  }
  if (result.failed > 0) {
    throw createError({
      statusCode: 500,
      message: `${result.failed} of ${result.total} purges failed`
    })
  }
  return { purged: result.total }
})

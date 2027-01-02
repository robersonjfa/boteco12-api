const assert = require('node:assert/strict')
const test = require('node:test')
const packageJson = require('../package.json')

const {
  JOB_NAMES,
  SCHEDULER_IDS,
  SCHEDULE_TIMEZONE,
  ENSURE_MONTHLY_CRON,
  REVALIDATE_SUBSCRIPTIONS_CRON,
  EVERY_MINUTE_MS,
} = require('../dist/jobs/constants')
const {
  getRequiredSchedules,
  registerBoteco12Schedules,
} = require('../dist/jobs/register-schedules')
const {
  DEFAULT_JOB_OPTIONS,
} = require('../dist/jobs/default-job-options')
const {
  getBullmqConnectionOptions,
} = require('../dist/jobs/redis-connection')
const { logger } = require('../dist/lib/logger')
const {
  listRoutableJobNames,
  processBoteco12Job,
} = require('../dist/jobs/processors/process-boteco12-job')
const {
  loadBullmqConfig,
  summarizeRedisUrl,
} = require('../dist/jobs/config')
const {
  periodRefFromDate,
} = require('../dist/lib/period-ref')
const {
  OpenScheduledRoundsJobService,
} = require('../dist/services/jobs/open-scheduled-rounds.job.service')
const {
  CloseScheduledRoundsJobService,
} = require('../dist/services/jobs/close-scheduled-rounds.job.service')
const {
  CloseExpiredRankingsJobService,
} = require('../dist/services/jobs/close-expired-rankings.job.service')
const {
  PublishScheduledMesasJobService,
} = require('../dist/services/jobs/publish-scheduled-mesas.job.service')
const {
  PublishMesaService,
} = require('../dist/services/bolao/publish-mesa.service')
const {
  EnsureMonthlyRankingsJobService,
} = require('../dist/services/jobs/ensure-monthly-rankings.job.service')
const {
  RevalidateSubscriptionsJobService,
} = require('../dist/services/jobs/revalidate-subscriptions.job.service')
const {
  CloseExpiredRankingsService,
} = require('../dist/services/ranking/close-expired-rankings.service')
const {
  EnsureMonthlyRankingsService,
} = require('../dist/services/ranking/ensure-monthly-rankings.service')
const {
  InternalJobRunnerService,
} = require('../dist/services/internal/internal-job-runner.service')
const { prisma } = require('../dist/lib/prisma')
const { MiniService } = require('../dist/services/mini/mini.service')
const { AppError } = require('../dist/errors/AppError')
const { OpenRoundService } = require('../dist/services/round/open-round.service')
const {
  CloseRoundService,
} = require('../dist/services/round/close-round.service')
const {
  CloseRankingService,
} = require('../dist/services/ranking/close-ranking.service')

test('registra todos os schedules obrigatorios com ids deterministicos', () => {
  const schedules = getRequiredSchedules()
  const ids = schedules.map(item => item.schedulerId)
  const names = schedules.map(item => item.jobName)

  assert.deepEqual(ids.sort(), [
    SCHEDULER_IDS.RECONCILE_MINI_DUELS,
    SCHEDULER_IDS.PROCESS_DUEL_GAMIFICATION,
    SCHEDULER_IDS.CLOSE_EXPIRED_RANKINGS,
    SCHEDULER_IDS.CLOSE_SCHEDULED_ROUNDS,
    SCHEDULER_IDS.ENSURE_MONTHLY_RANKINGS,
    SCHEDULER_IDS.OPEN_SCHEDULED_ROUNDS,
    SCHEDULER_IDS.PUBLISH_SCHEDULED_MESAS,
    SCHEDULER_IDS.RECONCILE_MONTHLY_RANKINGS,
    SCHEDULER_IDS.REVALIDATE_SUBSCRIPTIONS,
  ].sort())

  assert.ok(names.includes(JOB_NAMES.PROCESS_DUEL_GAMIFICATION))
  assert.ok(names.includes(JOB_NAMES.OPEN_SCHEDULED_ROUNDS))
  assert.ok(names.includes(JOB_NAMES.CLOSE_SCHEDULED_ROUNDS))
  assert.ok(names.includes(JOB_NAMES.CLOSE_EXPIRED_RANKINGS))
  assert.ok(names.includes(JOB_NAMES.PUBLISH_SCHEDULED_MESAS))
  assert.ok(names.includes(JOB_NAMES.ENSURE_MONTHLY_RANKINGS))
  assert.ok(names.includes(JOB_NAMES.RECONCILE_MONTHLY_RANKINGS))
  assert.ok(names.includes(JOB_NAMES.REVALIDATE_SUBSCRIPTIONS))

  const monthly = schedules.find(
    item => item.schedulerId === SCHEDULER_IDS.ENSURE_MONTHLY_RANKINGS
  )
  assert.equal(monthly.pattern, ENSURE_MONTHLY_CRON)
  assert.equal(monthly.tz, SCHEDULE_TIMEZONE)

  const subscriptions = schedules.find(
    item => item.schedulerId === SCHEDULER_IDS.REVALIDATE_SUBSCRIPTIONS
  )
  assert.equal(subscriptions.pattern, REVALIDATE_SUBSCRIPTIONS_CRON)
  assert.equal(subscriptions.tz, SCHEDULE_TIMEZONE)

  const everyMinute = schedules.filter(item => item.everyMs === EVERY_MINUTE_MS)
  assert.equal(everyMinute.length, 6)
})

test('gate do worker inclui a recuperação manual das Mesas agendadas', () => {
  assert.match(
    packageJson.scripts['test:worker'],
    /publish-scheduled-mesas-recovery\.test\.js/
  )
})

test('timezone America/Sao_Paulo deriva periodRef correto no virada do mes', () => {
  // 2026-08-01 00:30 BRT = 2026-08-01 03:30 UTC
  const brtMidnight = new Date('2026-08-01T03:30:00.000Z')
  assert.equal(periodRefFromDate(brtMidnight, 'America/Sao_Paulo'), '2026-08')

  // Still July in Sao Paulo (2026-08-01 00:30 UTC = July 31 21:30 BRT)
  const stillJuly = new Date('2026-08-01T00:30:00.000Z')
  assert.equal(periodRefFromDate(stillJuly, 'America/Sao_Paulo'), '2026-07')
})

test('registro de schedules usa Job Scheduler do BullMQ 6 sem APIs legadas de repeat', async t => {
  const originalInfo = logger.info
  t.after(() => {
    logger.info = originalInfo
  })
  logger.info = () => {}

  const calls = []
  const fakeQueue = {
    async upsertJobScheduler(schedulerId, repeat, template) {
      calls.push({ schedulerId, repeat, template })
      return { id: `job:${schedulerId}` }
    },
    getRepeatableJobs() {
      throw new Error('API legada de repeat nao deve ser usada')
    },
    add() {
      throw new Error('Queue.add com repeat nao deve ser usado')
    },
  }

  const schedules = await registerBoteco12Schedules(fakeQueue)

  assert.equal(calls.length, schedules.length)
  for (const schedule of getRequiredSchedules()) {
    const call = calls.find(item => item.schedulerId === schedule.schedulerId)
    assert.ok(call, `schedule ${schedule.schedulerId} deve ser registrado`)
    assert.deepEqual(
      call.repeat,
      schedule.everyMs != null
        ? { every: schedule.everyMs }
        : { pattern: schedule.pattern, tz: schedule.tz }
    )
    assert.equal(call.template.name, schedule.jobName)
    assert.deepEqual(call.template.data, { source: 'bullmq-scheduler' })
    assert.equal(call.template.opts, DEFAULT_JOB_OPTIONS)
    assert.equal('repeat' in call.template.opts, false)
  }
})

test('conexao Redis do BullMQ preserva opcoes para Redis e TLS', () => {
  const plain = getBullmqConnectionOptions('redis://:dummy@redis.internal:6380/2')
  assert.equal(plain.host, 'redis.internal')
  assert.equal(plain.port, 6380)
  assert.equal(plain.db, 2)
  assert.equal(plain.password, 'dummy')
  assert.equal(plain.maxRetriesPerRequest, null)
  assert.equal(plain.enableReadyCheck, true)
  assert.equal('tls' in plain, false)

  const secure = getBullmqConnectionOptions('rediss://redis.internal')
  assert.equal(secure.port, 6380)
  assert.deepEqual(secure.tls, {})
})

test('retry e retencao padrao usam backoff exponencial', () => {
  assert.equal(DEFAULT_JOB_OPTIONS.attempts, 5)
  assert.equal(DEFAULT_JOB_OPTIONS.backoff.type, 'exponential')
  assert.equal(DEFAULT_JOB_OPTIONS.backoff.delay, 5000)
  assert.ok(DEFAULT_JOB_OPTIONS.removeOnComplete.count >= 1)
  assert.ok(DEFAULT_JOB_OPTIONS.removeOnFail.count >= 1)
})

test('config BullMQ valida REDIS_URL e nao exige Redis para sumarizar URL', () => {
  assert.throws(
    () => loadBullmqConfig({}),
    /REDIS_URL/
  )

  const summary = summarizeRedisUrl('redis://:s3cret@redis.internal:6379/2')
  assert.equal(summary.host, 'redis.internal')
  assert.equal(summary.port, '6379')
  assert.equal(summary.db, '2')
  assert.equal(summary.hasAuth, true)
  assert.equal(JSON.stringify(summary).includes('s3cret'), false)
})

test('roteamento job -> service cobre todos os nomes conhecidos', async t => {
  const calls = []
  const originalMini = MiniService.reconcile
  const originalOpen = OpenScheduledRoundsJobService.execute
  const originalClose = CloseScheduledRoundsJobService.execute
  const originalExpired = CloseExpiredRankingsJobService.execute
  const originalPublishMesas = PublishScheduledMesasJobService.execute
  const originalMonthly = EnsureMonthlyRankingsJobService.execute
  const originalSubscriptions = RevalidateSubscriptionsJobService.execute

  t.after(() => {
    MiniService.reconcile = originalMini
    OpenScheduledRoundsJobService.execute = originalOpen
    CloseScheduledRoundsJobService.execute = originalClose
    CloseExpiredRankingsJobService.execute = originalExpired
    PublishScheduledMesasJobService.execute = originalPublishMesas
    EnsureMonthlyRankingsJobService.execute = originalMonthly
    RevalidateSubscriptionsJobService.execute = originalSubscriptions
  })

  MiniService.reconcile = async () => { calls.push('mini-duels'); return { processed: 0 } }
  OpenScheduledRoundsJobService.execute = async () => {
    calls.push('open')
    return { opened: 0, skipped: 0 }
  }
  CloseScheduledRoundsJobService.execute = async () => {
    calls.push('close')
    return { closed: 0, skipped: 0, executions: [] }
  }
  CloseExpiredRankingsJobService.execute = async () => {
    calls.push('expired')
    return { closedRankings: 0, execution: { id: '1', status: 'SUCCESS' } }
  }
  PublishScheduledMesasJobService.execute = async () => {
    calls.push('publish-mesas')
    return { publishedMesas: 0, execution: { id: '1', status: 'SUCCESS' } }
  }
  EnsureMonthlyRankingsJobService.execute = async input => {
    calls.push(`monthly:${input?.source || 'schedule'}`)
    return {
      periodRef: '2026-07',
      registrationOpen: false,
      firstRoundId: null,
      generalAdded: 0,
      proAdded: 0,
      execution: { id: '1', status: 'SUCCESS' },
    }
  }
  RevalidateSubscriptionsJobService.execute = async () => {
    calls.push('subscriptions')
    return { executionId: '1', status: 'SUCCESS', result: null }
  }

  for (const name of listRoutableJobNames()) {
    await processBoteco12Job({ name, id: 'job-1', attemptsMade: 0 })
  }

  assert.deepEqual(calls.sort(), [
    'mini-duels',
    'close',
    'expired',
    'monthly:reconcile',
    'monthly:schedule',
    'open',
    'publish-mesas',
    'subscriptions',
  ].sort())
})

test('abertura agendada nao abre nada quando nao ha rodada devida', async t => {
  const originalFindFirst = prisma.round.findFirst
  t.after(() => {
    prisma.round.findFirst = originalFindFirst
  })

  let calls = 0
  prisma.round.findFirst = async () => {
    calls += 1
    return null
  }

  const result = await OpenScheduledRoundsJobService.execute(new Date())
  assert.equal(result.opened, 0)
  assert.equal(result.skipped, 0)
  assert.equal(calls, 2) // already-open check + due draft lookup
})

test('abertura agendada respeita uma unica rodada OPEN', async t => {
  const originalFindFirst = prisma.round.findFirst
  const originalOpen = OpenRoundService.execute
  t.after(() => {
    prisma.round.findFirst = originalFindFirst
    OpenRoundService.execute = originalOpen
  })

  OpenRoundService.execute = async () => {
    throw new Error('should not open')
  }
  prisma.round.findFirst = async () => ({ id: 'open-1', number: 10 })

  const result = await OpenScheduledRoundsJobService.execute(new Date())
  assert.equal(result.opened, 0)
  assert.equal(result.skipped, 1)
  assert.equal(result.reason, 'round_already_open')
})

test('fechamento agendada e idempotente quando nao ha OPEN vencida', async t => {
  const originalFindMany = prisma.round.findMany
  t.after(() => {
    prisma.round.findMany = originalFindMany
  })

  prisma.round.findMany = async () => []
  const result = await CloseScheduledRoundsJobService.execute(new Date())
  assert.equal(result.closed, 0)
  assert.equal(result.skipped, 0)
  assert.deepEqual(result.executions, [])
})

test('fechamento agendada delega CloseRoundService por rodada', async t => {
  const originalFindMany = prisma.round.findMany
  const originalJob = InternalJobRunnerService.execute
  const originalClose = CloseRoundService.prototype.execute
  const originalEnsure = EnsureMonthlyRankingsService.execute
  t.after(() => {
    prisma.round.findMany = originalFindMany
    InternalJobRunnerService.execute = originalJob
    CloseRoundService.prototype.execute = originalClose
    EnsureMonthlyRankingsService.execute = originalEnsure
  })

  prisma.round.findMany = async () => [
    { id: 'r1', number: 1, closeAt: new Date('2026-07-01T12:00:00.000Z') },
  ]

  let closed = 0
  EnsureMonthlyRankingsService.execute = async () => ({
    periodRef: '2026-07',
    registrationOpen: false,
    firstRoundId: null,
    generalAdded: 0,
    proAdded: 0,
  })
  CloseRoundService.prototype.execute = async id => {
    closed += 1
    assert.equal(id, 'r1')
  }
  InternalJobRunnerService.execute = async input => ({
    executionId: 'exec-1',
    status: 'SUCCESS',
    result: await input.run(),
  })

  const result = await CloseScheduledRoundsJobService.execute(new Date())
  assert.equal(closed, 1)
  assert.equal(result.closed, 1)
})
test('close expired Mesas delega service e permite repeat sem duplicar settlement de dominio', async t => {
  const originalJob = InternalJobRunnerService.execute
  const originalClose = CloseExpiredRankingsService.prototype.execute
  t.after(() => {
    InternalJobRunnerService.execute = originalJob
    CloseExpiredRankingsService.prototype.execute = originalClose
  })

  let domainCalls = 0
  CloseExpiredRankingsService.prototype.execute = async () => {
    domainCalls += 1
    return { closed: 1 }
  }

  let allowRepeat
  InternalJobRunnerService.execute = async input => {
    allowRepeat = input.allowRepeat
    return {
      executionId: 'exec-expired',
      status: 'SUCCESS',
      result: await input.run(),
    }
  }

  const first = await CloseExpiredRankingsJobService.execute()
  const second = await CloseExpiredRankingsJobService.execute()

  assert.equal(allowRepeat, true)
  assert.equal(domainCalls, 2)
  assert.equal(first.closedRankings, 1)
  assert.equal(second.closedRankings, 1)
})

test('close expired audita falhas individuais e reprova o job depois de tentar todas as Mesas', async t => {
  const originalFindMany = prisma.ranking.findMany
  const originalRoundFindMany = prisma.round.findMany
  const originalAuditCreate = prisma.auditLog.create
  const originalClose = CloseRankingService.prototype.execute
  t.after(() => {
    prisma.ranking.findMany = originalFindMany
    prisma.round.findMany = originalRoundFindMany
    prisma.auditLog.create = originalAuditCreate
    CloseRankingService.prototype.execute = originalClose
  })

  prisma.round.findMany = async () => []
  prisma.ranking.findMany = async input => {
    if (input.where?.initializationStatus) return []
    if (input.where?.durationMode === 'ROUNDS') return []
    return [{ id: 'mesa-falhou' }, { id: 'mesa-fechou' }]
  }

  const attempted = []
  CloseRankingService.prototype.execute = async rankingId => {
    attempted.push(rankingId)
    if (rankingId === 'mesa-falhou') throw new Error('falha interna sensível')
  }

  const audits = []
  prisma.auditLog.create = async input => {
    audits.push(input.data)
    return { id: `audit-${audits.length}` }
  }

  await assert.rejects(
    () => new CloseExpiredRankingsService().execute(),
    /Falha ao encerrar 1 ranking\(s\): mesa-falhou/
  )
  assert.deepEqual(attempted, ['mesa-falhou', 'mesa-fechou'])
  assert.deepEqual(audits, [{
    action: 'RANKING_CLOSE_FAILED',
    entity: 'RANKING',
    entityId: 'mesa-falhou',
    metadata: { reason: 'ranking_close_failed' },
  }])
})

test('publica somente Mesas agendadas cujo início já chegou', async t => {
  const originalJob = InternalJobRunnerService.execute
  const originalFindMany = prisma.ranking.findMany
  const originalPublish = PublishMesaService.execute
  t.after(() => {
    InternalJobRunnerService.execute = originalJob
    prisma.ranking.findMany = originalFindMany
    PublishMesaService.execute = originalPublish
  })

  let query
  prisma.ranking.findMany = async input => {
    query = input
    return [
      { id: 'mesa-1', createdByUserId: 'owner-1' },
      { id: 'mesa-2', createdByUserId: 'owner-2' },
    ]
  }
  const published = []
  PublishMesaService.execute = async input => { published.push(input) }
  InternalJobRunnerService.execute = async input => ({
    executionId: 'exec-publish-mesas',
    status: 'SUCCESS',
    result: await input.run(),
  })

  const now = new Date('2026-09-19T18:00:00.000Z')
  const result = await PublishScheduledMesasJobService.execute(now)

  assert.deepEqual(query.where, {
    type: 'BOLAO',
    status: 'DRAFT',
    publishedAt: { not: null, lte: now },
  })
  assert.deepEqual(published, [
    { rankingId: 'mesa-1', requestedByUserId: 'owner-1' },
    { rankingId: 'mesa-2', requestedByUserId: 'owner-2' },
  ])
  assert.equal(result.publishedMesas, 2)
  assert.equal(result.failedMesas, 0)
})

test('publicação agendada audita a causa segura e continua processando as demais Mesas', async t => {
  const originalJob = InternalJobRunnerService.execute
  const originalFindMany = prisma.ranking.findMany
  const originalUpdateMany = prisma.ranking.updateMany
  const originalAuditCreate = prisma.auditLog.create
  const originalPublish = PublishMesaService.execute
  t.after(() => {
    InternalJobRunnerService.execute = originalJob
    prisma.ranking.findMany = originalFindMany
    prisma.ranking.updateMany = originalUpdateMany
    prisma.auditLog.create = originalAuditCreate
    PublishMesaService.execute = originalPublish
  })

  prisma.ranking.findMany = async () => [
    { id: 'mesa-sem-saldo', createdByUserId: 'owner-1' },
    { id: 'mesa-publicada', createdByUserId: 'owner-2' },
  ]
  const audited = []
  const scheduleUpdates = []
  prisma.ranking.updateMany = async input => {
    scheduleUpdates.push(input)
    return { count: 1 }
  }
  prisma.auditLog.create = async ({ data }) => { audited.push(data); return data }
  const calls = []
  PublishMesaService.execute = async input => {
    calls.push(input.rankingId)
    if (input.rankingId === 'mesa-sem-saldo') {
      throw new AppError('mensagem interna não deve aparecer', 'insufficient_balance', 400)
    }
  }
  InternalJobRunnerService.execute = async input => ({
    executionId: 'exec-publish-failure',
    status: 'SUCCESS',
    result: await input.run(),
  })

  const result = await PublishScheduledMesasJobService.execute(
    new Date('2026-09-19T18:00:00.000Z')
  )
  assert.equal(result.publishedMesas, 1)
  assert.equal(result.failedMesas, 1)
  assert.deepEqual(calls, ['mesa-sem-saldo', 'mesa-publicada'])
  assert.deepEqual(scheduleUpdates, [{
    where: { id: 'mesa-sem-saldo', status: 'DRAFT', publishedAt: { not: null } },
    data: { publishedAt: null },
  }])
  assert.deepEqual(audited[0], {
    userId: 'owner-1',
    action: 'BOLAO_SCHEDULED_PUBLICATION_FAILED',
    entity: 'RANKING',
    entityId: 'mesa-sem-saldo',
    metadata: { reason: 'insufficient_balance', scheduleCancelled: true },
  })
})

test('recuperacao mensal usa source reconcile e chama EnsureMonthlyRankingsService', async t => {
  const originalJob = InternalJobRunnerService.execute
  const originalEnsure = EnsureMonthlyRankingsService.execute
  t.after(() => {
    InternalJobRunnerService.execute = originalJob
    EnsureMonthlyRankingsService.execute = originalEnsure
  })

  let seen
  EnsureMonthlyRankingsService.execute = async input => {
    seen = input
    return {
      periodRef: input.periodRef,
      registrationOpen: false,
      firstRoundId: null,
      generalAdded: 0,
      proAdded: 0,
    }
  }
  InternalJobRunnerService.execute = async input => ({
    executionId: 'exec-month',
    status: 'SUCCESS',
    result: await input.run(),
  })

  const result = await EnsureMonthlyRankingsJobService.execute({
    now: new Date('2026-07-15T12:00:00.000Z'),
    source: 'reconcile',
  })

  assert.equal(seen.periodRef, '2026-07')
  assert.equal(result.periodRef, '2026-07')
  assert.equal(result.execution.status, 'SUCCESS')
})

test('processador rejeita job desconhecido sem vazar secrets', async () => {
  await assert.rejects(
    () => processBoteco12Job({ name: 'unknown-job', id: 'x', attemptsMade: 1 }),
    /Unknown Boteco12 job name/
  )
})

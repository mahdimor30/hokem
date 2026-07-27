import { generalLayout } from '@/layouts/general.js'
import { handScore, TRICKS_PER_HAND } from '@/lib/hokm'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { matchListQuery } from '@/pages/home.js'
import { useState } from 'react'
import * as z from 'zod'

export const matchQuery = root.lets
  .query()
  .input(z.object({ id: z.number().int() }))
  .loader(async ({ input }) => {
    const match = await prisma.match.findUniqueOrThrow({
      where: { id: input.id },
      include: {
        team1: { include: { player1: true, player2: true } },
        team2: { include: { player1: true, player2: true } },
        hands: { orderBy: { handNumber: 'asc' } },
      },
    })
    return { match }
  })
  .query()

export const handCreateMutation = root.lets
  .mutation()
  .input(
    z.object({
      matchId: z.number().int(),
      team1Bid: z.number().int().min(0).max(TRICKS_PER_HAND),
      team1Tricks: z.number().int().min(0).max(TRICKS_PER_HAND),
      team2Bid: z.number().int().min(0).max(TRICKS_PER_HAND),
    }),
  )
  .loader(async ({ input }) => {
    const team2Tricks = TRICKS_PER_HAND - input.team1Tricks
    const existingCount = await prisma.hand.count({ where: { matchId: input.matchId } })
    const hand = await prisma.hand.create({
      data: {
        matchId: input.matchId,
        handNumber: existingCount + 1,
        team1Bid: input.team1Bid,
        team1Tricks: input.team1Tricks,
        team1Score: handScore(input.team1Bid, input.team1Tricks),
        team2Bid: input.team2Bid,
        team2Tricks,
        team2Score: handScore(input.team2Bid, team2Tricks),
      },
    })
    return { hand }
  })
  .mutation({
    onSuccess: async (_data, variables) => {
      void matchQuery.invalidateQuery({ id: variables.matchId })
      void matchListQuery.invalidateQuery(true)
    },
  })

export const matchFinishMutation = root.lets
  .mutation()
  .input(z.object({ id: z.number().int() }))
  .loader(async ({ input }) => {
    const match = await prisma.match.update({ where: { id: input.id }, data: { finishedAt: new Date() } })
    return { match }
  })
  .mutation({
    onSuccess: async (_data, variables) => {
      void matchQuery.invalidateQuery({ id: variables.id })
      void matchListQuery.invalidateQuery(true)
    },
  })

export default generalLayout
  .lets('page', 'match', '/matches/:id')
  .params(z.object({ id: z.coerce.number().int() }))
  .with(matchQuery, ({ params }) => ({ id: params.id }))
  .head(({ data: { match } }) => `${match.team1.name} vs ${match.team2.name}`)
  .page(({ data: { match } }) => {
    const handMutation = handCreateMutation.useMutation()
    const finishMutation = matchFinishMutation.useMutation()

    const [team1Bid, setTeam1Bid] = useState('')
    const [team1Tricks, setTeam1Tricks] = useState('')
    const [team2Bid, setTeam2Bid] = useState('')

    const team1Total = match.hands.reduce((sum, h) => sum + h.team1Score, 0)
    const team2Total = match.hands.reduce((sum, h) => sum + h.team2Score, 0)
    const isFinished = !!match.finishedAt

    const team1TricksNum = Number(team1Tricks)
    const team2TricksPreview =
      team1Tricks !== '' && !Number.isNaN(team1TricksNum) ? TRICKS_PER_HAND - team1TricksNum : null

    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {match.team1.name} <span className="text-slate-400">در مقابل</span> {match.team2.name}
          </h1>
          <p className="text-sm text-slate-500">
            {match.team1.player1.name} و {match.team1.player2.name} — در مقابل — {match.team2.player1.name} و{' '}
            {match.team2.player2.name}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-center shadow-sm">
            <div className="text-sm font-medium text-slate-500">{match.team1.name}</div>
            <div className="mt-1 text-4xl font-bold text-blue-700">{team1Total}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-center shadow-sm">
            <div className="text-sm font-medium text-slate-500">{match.team2.name}</div>
            <div className="mt-1 text-4xl font-bold text-blue-700">{team2Total}</div>
          </div>
        </div>

        {isFinished ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-sm font-medium text-emerald-800">
            بازی تمام شده — برنده:{' '}
            {team1Total === team2Total ? 'مساوی' : team1Total > team2Total ? match.team1.name : match.team2.name}
          </div>
        ) : (
          <form
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            onSubmit={(e) => {
              e.preventDefault()
              const b1 = Number(team1Bid)
              const t1 = Number(team1Tricks)
              const b2 = Number(team2Bid)
              if (team1Bid === '' || team1Tricks === '' || team2Bid === '') return
              if (t1 < 0 || t1 > TRICKS_PER_HAND) {
                alert(`تعداد دست تیم اول باید بین ۰ و ${TRICKS_PER_HAND} باشد`)
                return
              }
              void handMutation
                .mutateAsync(
                  { matchId: match.id, team1Bid: b1, team1Tricks: t1, team2Bid: b2 },
                  {
                    onSuccess: async () => {
                      setTeam1Bid('')
                      setTeam1Tricks('')
                      setTeam2Bid('')
                    },
                  },
                )
                .catch((error) => alert(error.message))
            }}
          >
            <h2 className="text-sm font-semibold text-slate-900">ثبت دست جدید (دست شماره {match.hands.length + 1})</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <label className="space-y-1 text-xs font-medium text-slate-600">
                اعلام {match.team1.name}
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={TRICKS_PER_HAND}
                  value={team1Bid}
                  onChange={(e) => setTeam1Bid(e.target.value)}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-slate-600">
                دست بُرده {match.team1.name}
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={TRICKS_PER_HAND}
                  value={team1Tricks}
                  onChange={(e) => setTeam1Tricks(e.target.value)}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-slate-600">
                اعلام {match.team2.name}
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={TRICKS_PER_HAND}
                  value={team2Bid}
                  onChange={(e) => setTeam2Bid(e.target.value)}
                />
              </label>
              <div className="space-y-1 text-xs font-medium text-slate-600">
                دست بُرده {match.team2.name}
                <div className="mt-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-base text-slate-500">
                  {team2TricksPreview ?? '—'} (خودکار: {TRICKS_PER_HAND} − دست تیم اول)
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                className="order-2 rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 sm:order-1 sm:py-2"
                onClick={() => {
                  if (confirm('بازی تمام شود؟')) {
                    void finishMutation.mutateAsync({ id: match.id }).catch((error) => alert(error.message))
                  }
                }}
              >
                پایان بازی
              </button>
              <button
                type="submit"
                className="order-1 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300 sm:order-2 sm:py-2"
                disabled={handMutation.isPending}
              >
                {handMutation.isPending ? 'در حال ثبت...' : 'ثبت دست'}
              </button>
            </div>
          </form>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">تاریخچه‌ی دست‌ها</h2>
          {match.hands.length ? (
            <>
              {/* Mobile: one card per hand, easier to scan than a cramped table */}
              <ul className="space-y-2 sm:hidden">
                {match.hands
                  .slice()
                  .reverse()
                  .map((h) => (
                    <li key={h.id} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                      <div className="mb-1.5 text-xs font-medium text-slate-400">دست #{h.handNumber}</div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <div className="text-slate-500">{match.team1.name}</div>
                          <div>
                            اعلام {h.team1Bid} / بُرد {h.team1Tricks} ={' '}
                            <span
                              className={h.team1Score >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-red-600'}
                            >
                              {h.team1Score}
                            </span>
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">{match.team2.name}</div>
                          <div>
                            اعلام {h.team2Bid} / بُرد {h.team2Tricks} ={' '}
                            <span
                              className={h.team2Score >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-red-600'}
                            >
                              {h.team2Score}
                            </span>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
              </ul>

              {/* Larger screens: a compact table */}
              <table className="hidden w-full text-sm sm:table">
                <thead>
                  <tr className="border-b border-slate-100 text-right text-xs text-slate-400">
                    <th className="py-1 font-medium">دست</th>
                    <th className="py-1 font-medium">{match.team1.name} (اعلام/بُرد/امتیاز)</th>
                    <th className="py-1 font-medium">{match.team2.name} (اعلام/بُرد/امتیاز)</th>
                  </tr>
                </thead>
                <tbody>
                  {match.hands.map((h) => (
                    <tr key={h.id} className="border-b border-slate-50 last:border-0">
                      <td className="py-2 text-slate-500">#{h.handNumber}</td>
                      <td className="py-2">
                        {h.team1Bid} / {h.team1Tricks} /{' '}
                        <span className={h.team1Score >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-red-600'}>
                          {h.team1Score}
                        </span>
                      </td>
                      <td className="py-2">
                        {h.team2Bid} / {h.team2Tricks} /{' '}
                        <span className={h.team2Score >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-red-600'}>
                          {h.team2Score}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="text-sm text-slate-500">هنوز دستی ثبت نشده.</p>
          )}
        </div>
      </div>
    )
  })

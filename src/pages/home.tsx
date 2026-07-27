import { generalLayout } from '@/layouts/general.js'
import { Link, navigate } from '@/lib/navigation'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { teamListQuery } from '@/pages/teams.js'
import { useState } from 'react'
import * as z from 'zod'

export const matchListQuery = root.lets
  .query()
  .loader(async () => {
    const matches = await prisma.match.findMany({
      include: { team1: true, team2: true, hands: true },
      orderBy: { createdAt: 'desc' },
    })
    return {
      matches: matches.map((m) => ({
        id: m.id,
        createdAt: m.createdAt,
        finishedAt: m.finishedAt,
        team1: m.team1,
        team2: m.team2,
        team1Score: m.hands.reduce((sum, h) => sum + h.team1Score, 0),
        team2Score: m.hands.reduce((sum, h) => sum + h.team2Score, 0),
        handsPlayed: m.hands.length,
      })),
    }
  })
  .query()

export const matchCreateMutation = root.lets
  .mutation()
  .input(z.object({ team1Id: z.number().int(), team2Id: z.number().int() }))
  .loader(async ({ input }) => {
    if (input.team1Id === input.team2Id) {
      throw new Error('دو تیم باید متفاوت باشند')
    }
    const match = await prisma.match.create({
      data: { team1Id: input.team1Id, team2Id: input.team2Id },
    })
    return { match }
  })
  .mutation({
    onSuccess: async () => {
      void matchListQuery.invalidateQuery(true)
    },
  })

export default generalLayout
  .lets('page', 'home', '/')
  .head({ title: 'بازی‌ها', titleTemplate: null })
  .page(() => {
    const matchesQuery = matchListQuery.useQuery()
    const teamsQuery = teamListQuery.useQuery()
    const createMutation = matchCreateMutation.useMutation()

    const [team1Id, setTeam1Id] = useState('')
    const [team2Id, setTeam2Id] = useState('')

    const teams = teamsQuery.data?.teams ?? []
    const matches = matchesQuery.data?.matches ?? []
    const ongoing = matches.filter((m) => !m.finishedAt)
    const finished = matches.filter((m) => m.finishedAt)

    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">حکم — بازی‌ها</h1>
          <p className="text-slate-600">یه بازی جدید بین دو تیم شروع کن، یا بازی‌های در جریان رو ادامه بده.</p>
        </div>

        <form
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[2fr_2fr_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            const t1 = Number(team1Id)
            const t2 = Number(team2Id)
            if (!t1 || !t2) return
            void createMutation
              .mutateAsync(
                { team1Id: t1, team2Id: t2 },
                {
                  onSuccess: async ({ match }) => {
                    setTeam1Id('')
                    setTeam2Id('')
                    await navigate('match', { id: match.id })
                  },
                },
              )
              .catch((error) => alert(error.message))
          }}
        >
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700"
            value={team1Id}
            onChange={(e) => setTeam1Id(e.target.value)}
          >
            <option value="">تیم اول</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700"
            value={team2Id}
            onChange={(e) => setTeam2Id(e.target.value)}
          >
            <option value="">تیم دوم</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-base font-medium text-white sm:py-2 sm:text-sm hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300"
            type="submit"
            disabled={createMutation.isPending || teams.length < 2}
          >
            {createMutation.isPending ? '...' : 'شروع بازی'}
          </button>
        </form>

        {ongoing.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">در جریان</h2>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
              {ongoing.map((m) => (
                <li key={m.id}>
                  <Link
                    route="match"
                    input={{ id: m.id }}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"
                  >
                    <span className="text-sm font-medium text-slate-900">
                      {m.team1.name} <span className="text-slate-400">vs</span> {m.team2.name}
                    </span>
                    <span className="text-sm font-semibold text-blue-700">
                      {m.team1Score} - {m.team2Score}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {finished.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">تمام‌شده</h2>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
              {finished.map((m) => (
                <li key={m.id}>
                  <Link
                    route="match"
                    input={{ id: m.id }}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"
                  >
                    <span className="text-sm font-medium text-slate-900">
                      {m.team1.name} <span className="text-slate-400">vs</span> {m.team2.name}
                    </span>
                    <span className="text-sm font-semibold text-slate-600">
                      {m.team1Score} - {m.team2Score}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {matches.length === 0 && !matchesQuery.isLoading && (
          <p className="text-sm text-slate-500">
            هنوز بازی‌ای شروع نشده — اول از صفحه‌ی{' '}
            <Link className="font-medium text-blue-700 hover:underline" route="teams">
              Teams
            </Link>{' '}
            تیم بساز، بعد از همینجا بازی رو شروع کن.
          </p>
        )}
      </div>
    )
  })

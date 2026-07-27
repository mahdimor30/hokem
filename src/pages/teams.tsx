import { generalLayout } from '@/layouts/general.js'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { playerListQuery } from '@/pages/players.js'
import { useState } from 'react'
import * as z from 'zod'

export const teamListQuery = root.lets
  .query()
  .loader(async () => {
    const teams = await prisma.team.findMany({
      include: { player1: true, player2: true },
      orderBy: { createdAt: 'asc' },
    })
    return { teams }
  })
  .query()

export const teamCreateMutation = root.lets
  .mutation()
  .input(
    z.object({
      name: z.string().min(1).max(60),
      player1Id: z.number().int(),
      player2Id: z.number().int(),
    }),
  )
  .loader(async ({ input }) => {
    if (input.player1Id === input.player2Id) {
      throw new Error('دو بازیکن تیم باید متفاوت باشند')
    }
    const team = await prisma.team.create({
      data: { name: input.name, player1Id: input.player1Id, player2Id: input.player2Id },
    })
    return { team }
  })
  .mutation({
    onSuccess: async () => {
      void teamListQuery.invalidateQuery(true)
    },
  })

export const teamDeleteMutation = root.lets
  .mutation()
  .input(z.object({ id: z.number().int() }))
  .loader(async ({ input }) => {
    await prisma.team.delete({ where: { id: input.id } })
    return { ok: true }
  })
  .mutation({
    onSuccess: async () => {
      void teamListQuery.invalidateQuery(true)
    },
  })

export default generalLayout
  .lets('page', 'teams', '/teams')
  .head({ title: 'Teams' })
  .page(() => {
    const teamsQuery = teamListQuery.useQuery()
    const playersQuery = playerListQuery.useQuery()
    const createMutation = teamCreateMutation.useMutation()
    const deleteMutation = teamDeleteMutation.useMutation()

    const [name, setName] = useState('')
    const [player1Id, setPlayer1Id] = useState('')
    const [player2Id, setPlayer2Id] = useState('')

    const players = playersQuery.data?.players ?? []

    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Teams</h1>
          <p className="text-slate-600">هر تیم حکم از دو بازیکن ثابت تشکیل می‌شود.</p>
        </div>

        <form
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[2fr_1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            const p1 = Number(player1Id)
            const p2 = Number(player2Id)
            if (!name.trim() || !p1 || !p2) return
            void createMutation
              .mutateAsync(
                { name: name.trim(), player1Id: p1, player2Id: p2 },
                {
                  onSuccess: async () => {
                    setName('')
                    setPlayer1Id('')
                    setPlayer2Id('')
                  },
                },
              )
              .catch((error) => alert(error.message))
          }}
        >
          <input
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700 placeholder:text-slate-400"
            placeholder="اسم تیم (مثلاً تیم علی-رضا)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700"
            value={player1Id}
            onChange={(e) => setPlayer1Id(e.target.value)}
          >
            <option value="">بازیکن ۱</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700"
            value={player2Id}
            onChange={(e) => setPlayer2Id(e.target.value)}
          >
            <option value="">بازیکن ۲</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-base font-medium text-white sm:py-2 sm:text-sm hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300"
            type="submit"
            disabled={createMutation.isPending || players.length < 2}
          >
            {createMutation.isPending ? '...' : 'ساخت تیم'}
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {teamsQuery.isLoading ? (
            <p className="text-sm text-slate-500">در حال بارگذاری...</p>
          ) : teamsQuery.data?.teams.length ? (
            <ul className="divide-y divide-slate-100">
              {teamsQuery.data.teams.map((team) => (
                <li key={team.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{team.name}</div>
                    <div className="text-xs text-slate-400">
                      {team.player1.name} و {team.player2.name}
                    </div>
                  </div>
                  <button
                    className="rounded-md px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                    onClick={() => {
                      if (confirm(`تیم "${team.name}" حذف شود؟`)) {
                        void deleteMutation.mutateAsync({ id: team.id }).catch((error) => alert(error.message))
                      }
                    }}
                  >
                    حذف
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">هنوز تیمی نساختی — اول باید حداقل ۲ بازیکن داشته باشی.</p>
          )}
        </div>
      </div>
    )
  })

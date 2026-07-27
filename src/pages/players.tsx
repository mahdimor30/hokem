import { generalLayout } from '@/layouts/general.js'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { useState } from 'react'
import * as z from 'zod'

export const playerListQuery = root.lets
  .query()
  .loader(async () => {
    const players = await prisma.player.findMany({ orderBy: { createdAt: 'asc' } })
    return { players }
  })
  .query()

export const playerCreateMutation = root.lets
  .mutation()
  .input(z.object({ name: z.string().min(1).max(60) }))
  .loader(async ({ input }) => {
    const player = await prisma.player.create({ data: { name: input.name } })
    return { player }
  })
  .mutation({
    onSuccess: async () => {
      void playerListQuery.invalidateQuery(true)
    },
  })

export const playerDeleteMutation = root.lets
  .mutation()
  .input(z.object({ id: z.number().int() }))
  .loader(async ({ input }) => {
    await prisma.player.delete({ where: { id: input.id } })
    return { ok: true }
  })
  .mutation({
    onSuccess: async () => {
      void playerListQuery.invalidateQuery(true)
    },
  })

export default generalLayout
  .lets('page', 'players', '/players')
  .head({ title: 'Players' })
  .page(() => {
    const playersQuery = playerListQuery.useQuery()
    const createMutation = playerCreateMutation.useMutation()
    const deleteMutation = playerDeleteMutation.useMutation()
    const [name, setName] = useState('')

    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Players</h1>
          <p className="text-slate-600">Add every player that will take part in the game.</p>
        </div>

        <form
          className="flex gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            void createMutation
              .mutateAsync({ name: name.trim() }, { onSuccess: async () => setName('') })
              .catch((error) => alert(error.message))
          }}
        >
          <input
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700 placeholder:text-slate-400"
            placeholder="Player name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            className="inline-flex shrink-0 items-center rounded-lg bg-blue-600 px-4 py-2.5 text-base font-medium text-white sm:py-2 sm:text-sm hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300"
            type="submit"
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? 'Adding...' : 'Add player'}
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {playersQuery.isLoading ? (
            <p className="text-sm text-slate-500">Loading players...</p>
          ) : playersQuery.error ? (
            <p className="text-sm text-slate-500">Could not load players.</p>
          ) : playersQuery.data?.players.length ? (
            <ul className="divide-y divide-slate-100">
              {playersQuery.data.players.map((player) => (
                <li key={player.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-sm font-medium text-slate-900">{player.name}</span>
                  <button
                    className="rounded-md px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                    onClick={() => {
                      if (confirm(`Remove ${player.name}?`)) {
                        void deleteMutation.mutateAsync({ id: player.id }).catch((error) => alert(error.message))
                      }
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No players yet — add the first one above.</p>
          )}
        </div>
      </div>
    )
  })

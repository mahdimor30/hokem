import { generalLayout } from '@/layouts/general.js'
import { Skeleton } from '@/components/ui/skeleton'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { playersCollection } from '@/lib/collections'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useLiveQuery } from '@tanstack/react-db'
import { useState } from 'react'
import * as z from 'zod'

// These stay exported for the server side (the collection's queryFn/onInsert/
// onDelete call `.fetchQuery()` / `.fetchMutation()` on them directly — see
// src/lib/collections.ts). The page component itself no longer calls
// `.useQuery()` / `.useMutation()` on these — it reads/writes through the
// collection instead, which is what gives it optimistic updates + an offline
// queue "for free" once `@tanstack/offline-transactions` persistence is added.
export const playerListQuery = root.lets
  .query()
  .loader(async () => {
    // Soft-deleted players are hidden from every list, but their id stays
    // valid for any team/match that already references them.
    const players = await prisma.player.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } })
    return { players }
  })
  .query()

export const playerCreateMutation = root.lets
  .mutation()
  .input(z.object({ id: z.string().min(1), name: z.string().min(1).max(60) }))
  .loader(async ({ input }) => {
    // `id` comes from the client (crypto.randomUUID()) so the optimistic row
    // in playersCollection and the real database row share the same id —
    // otherwise the collection ends up with two rows for one player.
    const player = await prisma.player.create({ data: { id: input.id, name: input.name } })
    return { player }
  })
  .mutation()

export const playerDeleteMutation = root.lets
  .mutation()
  .input(z.object({ id: z.string() }))
  .loader(async ({ input }) => {
    // Soft delete: a player might already be on a team (and that team might
    // already be in a finished match), so a hard delete would fail on the
    // foreign key or silently orphan history. Hiding it is enough.
    await prisma.player.update({ where: { id: input.id }, data: { deletedAt: new Date() } })
    return { ok: true }
  })
  .mutation()

export default generalLayout
  .lets('page', 'players', '/players')
  .head({ title: 'Players' })
  // Same reason as home.tsx: useLiveQuery (playersCollection) has no
  // getServerSnapshot and can't render on the server.
  .clientOnly(() => (
    <div className="space-y-6">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  ))
  .page(() => {
    const { data: players, isLoading } = useLiveQuery((q) => q.from({ player: playersCollection }))
    const [name, setName] = useState('')

    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Players</h1>
          <p className="text-muted-foreground">Add every player that will take part in the game.</p>
        </div>

        <Card>
          <CardContent className="p-5">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!name.trim()) return
                const tx = playersCollection.insert({ id: crypto.randomUUID(), name: name.trim() })
                setName('')
                tx.isPersisted.promise.catch((error) => alert(error.message))
              }}
            >
              <Input placeholder="Player name" value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit">Add player</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading players...</p>
            ) : players.length ? (
              <ul className="divide-y divide-border">
                {players.map((player) => (
                  <li key={player.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-sm font-medium text-foreground">{player.name}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        if (confirm(`Remove ${player.name}?`)) {
                          const tx = playersCollection.delete(player.id)
                          tx.isPersisted.promise.catch((error) => alert(error.message))
                        }
                      }}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No players yet — add the first one above.</p>
            )}
          </CardContent>
        </Card>
      </div>
    )
  })

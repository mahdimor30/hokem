import { generalLayout } from '@/layouts/general.js'
import { Skeleton } from '@/components/ui/skeleton'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { playersCollection, teamsCollection } from '@/lib/collections'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { eq, useLiveQuery } from '@tanstack/react-db'
import { useState } from 'react'
import * as z from 'zod'

export const teamListQuery = root.lets
  .query()
  .loader(async () => {
    const teams = await prisma.team.findMany({
      where: { deletedAt: null },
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
      id: z.string().min(1),
      name: z.string().min(1).max(60),
      player1Id: z.string(),
      player2Id: z.string(),
    }),
  )
  .loader(async ({ input }) => {
    if (input.player1Id === input.player2Id) {
      throw new Error('دو بازیکن تیم باید متفاوت باشند')
    }
    // Same id-forwarding as players.tsx — keeps the optimistic row and the
    // real database row on the same id.
    const team = await prisma.team.create({
      data: { id: input.id, name: input.name, player1Id: input.player1Id, player2Id: input.player2Id },
    })
    return { team }
  })
  .mutation()

export const teamDeleteMutation = root.lets
  .mutation()
  .input(z.object({ id: z.string() }))
  .loader(async ({ input }) => {
    // Soft delete — a "deleted" team may still be attached to past matches,
    // so we just hide it instead of hard-deleting (which would fail on the
    // foreign key from Match anyway).
    await prisma.team.update({ where: { id: input.id }, data: { deletedAt: new Date() } })
    return { ok: true }
  })
  .mutation()

export default generalLayout
  .lets('page', 'teams', '/teams')
  .head({ title: 'Teams' })
  // Same reason as home.tsx/players.tsx: this page joins two useLiveQuery
  // collections, which can't render on the server.
  .clientOnly(() => (
    <div className="space-y-6">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  ))
  .page(() => {
    // Join teams -> player1/player2, so a team card always shows the current
    // player name even if the collections synced at slightly different times.
    const { data: teamRows, isLoading } = useLiveQuery((q) =>
      q
        .from({ team: teamsCollection })
        .join({ player1: playersCollection }, ({ team, player1 }) => eq(team.player1Id, player1.id))
        .join({ player2: playersCollection }, ({ team, player2 }) => eq(team.player2Id, player2.id))
        .select(({ team, player1, player2 }) => ({ ...team, player1, player2 })),
    )
    const { data: players } = useLiveQuery((q) => q.from({ player: playersCollection }))

    const [name, setName] = useState('')
    const [player1Id, setPlayer1Id] = useState('')
    const [player2Id, setPlayer2Id] = useState('')

    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Teams</h1>
          <p className="text-muted-foreground">هر تیم حکم از دو بازیکن ثابت تشکیل می‌شود.</p>
        </div>

        <Card>
          <CardContent className="p-5">
            <form
              className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]"
              onSubmit={(e) => {
                e.preventDefault()
                if (!name.trim() || !player1Id || !player2Id) return
                if (player1Id === player2Id) {
                  alert('دو بازیکن تیم باید متفاوت باشند')
                  return
                }
                const tx = teamsCollection.insert({ id: crypto.randomUUID(), name: name.trim(), player1Id, player2Id })
                setName('')
                setPlayer1Id('')
                setPlayer2Id('')
                tx.isPersisted.promise.catch((error) => alert(error.message))
              }}
            >
              <Input
                placeholder="اسم تیم (مثلاً تیم علی-رضا)"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Select value={player1Id} onValueChange={setPlayer1Id}>
                <SelectTrigger>
                  <SelectValue placeholder="بازیکن ۱" />
                </SelectTrigger>
                <SelectContent>
                  {players.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={player2Id} onValueChange={setPlayer2Id}>
                <SelectTrigger>
                  <SelectValue placeholder="بازیکن ۲" />
                </SelectTrigger>
                <SelectContent>
                  {players.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" disabled={players.length < 2}>
                ساخت تیم
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">در حال بارگذاری...</p>
            ) : teamRows.length ? (
              <ul className="divide-y divide-border">
                {teamRows.map((team) => (
                  <li key={team.id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <div className="text-sm font-semibold text-foreground">{team.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {team.player1.name} و {team.player2.name}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        if (confirm(`تیم "${team.name}" حذف شود؟`)) {
                          const tx = teamsCollection.delete(team.id)
                          tx.isPersisted.promise.catch((error) => alert(error.message))
                        }
                      }}
                    >
                      حذف
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">هنوز تیمی نساختی — اول باید حداقل ۲ بازیکن داشته باشی.</p>
            )}
          </CardContent>
        </Card>
      </div>
    )
  })

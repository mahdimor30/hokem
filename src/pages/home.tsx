import { generalLayout } from '@/layouts/general.js'
import { Skeleton } from '@/components/ui/skeleton'
import { Link, navigate } from '@/lib/navigation'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { teamsCollection } from '@/lib/collections'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useLiveQuery } from '@tanstack/react-db'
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
  .input(z.object({ team1Id: z.string(), team2Id: z.string() }))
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
  // TanStack DB's useLiveQuery has no getServerSnapshot, so it can't render
  // on the server (that's the "Missing getServerSnapshot" crash). The layout
  // around this page still SSRs; only this page's own body renders
  // client-only, with a skeleton in the HTML until hydration takes over.
  .clientOnly(() => (
    <div className="space-y-6">
      <div className="space-y-1">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-5 w-80" />
      </div>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  ))
  .page(() => {
    const matchesQuery = matchListQuery.useQuery()
    const { data: teams } = useLiveQuery((q) => q.from({ team: teamsCollection }))
    const createMutation = matchCreateMutation.useMutation()

    const [team1Id, setTeam1Id] = useState('')
    const [team2Id, setTeam2Id] = useState('')

    const matches = matchesQuery.data?.matches ?? []
    const ongoing = matches.filter((m) => !m.finishedAt)
    const finished = matches.filter((m) => m.finishedAt)

    return (
      <div className="space-y-6">
        {/* Atmospheric felt-table hero */}
        <div className="felt-texture relative flex h-32 flex-col justify-end overflow-hidden rounded-xl border border-primary/20 p-5 shadow-lg">
          <h2 className="text-xl font-extrabold text-primary">میز سلطنتی آماده است</h2>
          <p className="text-sm text-success/80">برای یک بازی پر هیجان آماده‌اید؟</p>
        </div>

        <Card>
          <CardContent className="p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
              ➕ ایجاد بازی جدید
            </h3>
            <form
              className="grid gap-3 sm:grid-cols-[2fr_2fr_auto]"
              onSubmit={(e) => {
                e.preventDefault()
                if (!team1Id || !team2Id) return
                void createMutation
                  .mutateAsync(
                    { team1Id, team2Id },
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
              <Select value={team1Id} onValueChange={setTeam1Id}>
                <SelectTrigger>
                  <SelectValue placeholder="تیم اول" />
                </SelectTrigger>
                <SelectContent>
                  {teams.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={team2Id} onValueChange={setTeam2Id}>
                <SelectTrigger>
                  <SelectValue placeholder="تیم دوم" />
                </SelectTrigger>
                <SelectContent>
                  {teams.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" disabled={createMutation.isPending || teams.length < 2}>
                {createMutation.isPending ? '...' : 'شروع بازی'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {ongoing.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">در جریان</h2>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {ongoing.map((m) => (
                <Link key={m.id} route="match" input={{ id: m.id }} className="block min-w-[240px] shrink-0">
                  <Card className="border-e-4 border-e-primary">
                    <CardContent className="p-4">
                      <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
                        <span>{m.handsPlayed} دست بازی شده</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 text-center">
                          <div className="text-xs text-muted-foreground">{m.team1.name}</div>
                          <div className="text-2xl font-bold text-primary">{m.team1Score}</div>
                        </div>
                        <div className="h-8 w-px bg-border" />
                        <div className="flex-1 text-center">
                          <div className="text-xs text-muted-foreground">{m.team2.name}</div>
                          <div className="text-2xl font-bold text-foreground">{m.team2Score}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {finished.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">تمام‌شده</h2>
            <ul className="space-y-2">
              {finished.map((m) => {
                const won = m.team1Score > m.team2Score
                const tied = m.team1Score === m.team2Score
                return (
                  <li key={m.id}>
                    <Link
                      route="match"
                      input={{ id: m.id }}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/60 px-4 py-3 hover:bg-accent"
                    >
                      <span className="text-sm font-medium text-foreground">
                        {m.team1.name} <span className="text-muted-foreground">vs</span> {m.team2.name}
                      </span>
                      <Badge variant={tied ? 'outline' : won ? 'success' : 'destructive'}>
                        {m.team1Score} - {m.team2Score}
                      </Badge>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {matches.length === 0 && !matchesQuery.isLoading && (
          <p className="text-sm text-muted-foreground">
            هنوز بازی‌ای شروع نشده — اول از صفحه‌ی{' '}
            <Link className="font-medium text-primary hover:underline" route="teams">
              Teams
            </Link>{' '}
            تیم بساز، بعد از همینجا بازی رو شروع کن.
          </p>
        )}
      </div>
    )
  })

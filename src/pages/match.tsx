import { generalLayout } from '@/layouts/general.js'
import { handScore, TRICKS_PER_HAND } from '@/lib/hokm'
import { prisma } from '@/lib/prisma'
import { root } from '@/lib/root'
import { matchListQuery } from '@/pages/home.js'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useState } from 'react'
import * as z from 'zod'

export const matchQuery = root.lets
  .query()
  .input(z.object({ id: z.string() }))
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
      matchId: z.string(),
      team1Bid: z.number().int().min(0).max(TRICKS_PER_HAND),
      team1Tricks: z.number().int().min(0).max(TRICKS_PER_HAND),
      team2Bid: z.number().int().min(0).max(TRICKS_PER_HAND),
    }),
  )
  .loader(async ({ input }) => {
    const team2Tricks = TRICKS_PER_HAND - input.team1Tricks
    // Wrapped in a transaction so two hands submitted at the same instant
    // (double-tap, or two people on the same match) can't both read the same
    // count and end up with a duplicate handNumber.
    const hand = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.hand.count({ where: { matchId: input.matchId } })
      return tx.hand.create({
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
  .input(z.object({ id: z.string() }))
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
  .params(z.object({ id: z.string() }))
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {match.team1.name} <span className="text-muted-foreground">در مقابل</span> {match.team2.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {match.team1.player1.name} و {match.team1.player2.name} — در مقابل — {match.team2.player1.name} و{' '}
            {match.team2.player2.name}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-5 text-center">
              <div className="text-sm font-medium text-muted-foreground">{match.team1.name}</div>
              <div className="mt-1 text-4xl font-bold text-primary">{team1Total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-center">
              <div className="text-sm font-medium text-muted-foreground">{match.team2.name}</div>
              <div className="mt-1 text-4xl font-bold text-primary">{team2Total}</div>
            </CardContent>
          </Card>
        </div>

        {isFinished ? (
          <Card className="border-success/30 bg-success/10">
            <CardContent className="p-4 text-center text-sm font-medium text-success">
              بازی تمام شده — برنده:{' '}
              {team1Total === team2Total ? 'مساوی' : team1Total > team2Total ? match.team1.name : match.team2.name}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-5">
              <form
                className="space-y-3"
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
                <h2 className="text-sm font-semibold text-foreground">
                  ثبت دست جدید (دست شماره {match.hands.length + 1})
                </h2>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Label className="flex-col items-start space-y-1">
                    اعلام {match.team1.name}
                    <Input
                      className="mt-1"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={TRICKS_PER_HAND}
                      value={team1Bid}
                      onChange={(e) => setTeam1Bid(e.target.value)}
                    />
                  </Label>
                  <Label className="flex-col items-start space-y-1">
                    دست بُرده {match.team1.name}
                    <Input
                      className="mt-1"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={TRICKS_PER_HAND}
                      value={team1Tricks}
                      onChange={(e) => setTeam1Tricks(e.target.value)}
                    />
                  </Label>
                  <Label className="flex-col items-start space-y-1">
                    اعلام {match.team2.name}
                    <Input
                      className="mt-1"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={TRICKS_PER_HAND}
                      value={team2Bid}
                      onChange={(e) => setTeam2Bid(e.target.value)}
                    />
                  </Label>
                  <div className="space-y-1 text-xs font-medium text-muted-foreground">
                    دست بُرده {match.team2.name}
                    <div className="mt-1 rounded-lg border border-dashed border-input bg-muted px-3 py-2.5 text-base text-muted-foreground">
                      {team2TricksPreview ?? '—'} (خودکار: {TRICKS_PER_HAND} − دست تیم اول)
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    className="order-2 sm:order-1"
                    onClick={() => {
                      if (confirm('بازی تمام شود؟')) {
                        void finishMutation.mutateAsync({ id: match.id }).catch((error) => alert(error.message))
                      }
                    }}
                  >
                    پایان بازی
                  </Button>
                  <Button type="submit" className="order-1 sm:order-2" disabled={handMutation.isPending}>
                    {handMutation.isPending ? 'در حال ثبت...' : 'ثبت دست'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-foreground">تاریخچه‌ی دست‌ها</h2>
            {match.hands.length ? (
              <>
                {/* Mobile: one card per hand, easier to scan than a cramped table */}
                <ul className="space-y-2 sm:hidden">
                  {match.hands
                    .slice()
                    .reverse()
                    .map((h) => (
                      <li key={h.id} className="rounded-lg border border-border bg-muted/40 p-3">
                        <div className="mb-1.5 text-xs font-medium text-muted-foreground">دست #{h.handNumber}</div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <div className="text-muted-foreground">{match.team1.name}</div>
                            <div>
                              اعلام {h.team1Bid} / بُرد {h.team1Tricks} ={' '}
                              <Badge variant={h.team1Score >= 0 ? 'success' : 'destructive'}>{h.team1Score}</Badge>
                            </div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">{match.team2.name}</div>
                            <div>
                              اعلام {h.team2Bid} / بُرد {h.team2Tricks} ={' '}
                              <Badge variant={h.team2Score >= 0 ? 'success' : 'destructive'}>{h.team2Score}</Badge>
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                </ul>

                {/* Larger screens: a compact table */}
                <Table className="hidden sm:table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>دست</TableHead>
                      <TableHead>{match.team1.name} (اعلام/بُرد/امتیاز)</TableHead>
                      <TableHead>{match.team2.name} (اعلام/بُرد/امتیاز)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {match.hands.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell className="text-muted-foreground">#{h.handNumber}</TableCell>
                        <TableCell>
                          {h.team1Bid} / {h.team1Tricks} /{' '}
                          <Badge variant={h.team1Score >= 0 ? 'success' : 'destructive'}>{h.team1Score}</Badge>
                        </TableCell>
                        <TableCell>
                          {h.team2Bid} / {h.team2Tricks} /{' '}
                          <Badge variant={h.team2Score >= 0 ? 'success' : 'destructive'}>{h.team2Score}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">هنوز دستی ثبت نشده.</p>
            )}
          </CardContent>
        </Card>
      </div>
    )
  })

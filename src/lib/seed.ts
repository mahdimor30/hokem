import { prisma } from '@/lib/prisma'

export const seed = async () => {
  await prisma.hand.deleteMany()
  await prisma.match.deleteMany()
  await prisma.team.deleteMany()
  await prisma.player.deleteMany()

  const [ali, reza, sara, mina] = await Promise.all(
    ['علی', 'رضا', 'سارا', 'مینا'].map((name) => prisma.player.create({ data: { name } })),
  )

  await prisma.team.create({
    data: { name: 'تیم علی-رضا', player1Id: ali.id, player2Id: reza.id },
  })
  await prisma.team.create({
    data: { name: 'تیم سارا-مینا', player1Id: sara.id, player2Id: mina.id },
  })
}

if (import.meta.main) {
  seed()
    .then(() => {
      console.info('Seeded 4 players and 2 teams.')
    })
    .catch((error) => {
      console.error('Seed failed.', error)
      process.exitCode = 1
    })
}

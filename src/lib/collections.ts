import { playerCreateMutation, playerDeleteMutation, playerListQuery } from '@/pages/players.js'
import { teamCreateMutation, teamDeleteMutation, teamListQuery } from '@/pages/teams.js'
import { queryClient } from '@/lib/query-client'
import { createCollection } from '@tanstack/react-db'
import { queryCollectionOptions } from '@tanstack/query-db-collection'

export interface PlayerRow {
  id: string
  name: string
}

export const playersCollection = createCollection(
  queryCollectionOptions<PlayerRow>({
    queryKey: ['players-collection'],
    queryClient,
    getKey: (player) => player.id,
    // `.fetchQuery()` is point0's imperative, non-hook read — same server
    // endpoint the old `playerListQuery.useQuery()` call used.
    queryFn: async () => {
      const { players } = await playerListQuery.fetchQuery()
      return players
    },
    // The item passed to `playersCollection.insert(...)` carries a
    // client-generated `id` (crypto.randomUUID()). We forward that same id
    // to the server so the row Prisma creates has the exact id the
    // optimistic row already has — no id swap, no orphaned optimistic row.
    onInsert: async ({ transaction }) => {
      const { modified } = transaction.mutations[0]
      await playerCreateMutation.fetchMutation({ id: modified.id, name: modified.name })
    },
    onDelete: async ({ transaction }) => {
      const { original } = transaction.mutations[0]
      await playerDeleteMutation.fetchMutation({ id: original.id })
    },
  }),
)

export interface TeamRow {
  id: string
  name: string
  player1Id: string
  player2Id: string
}

export const teamsCollection = createCollection(
  queryCollectionOptions<TeamRow>({
    queryKey: ['teams-collection'],
    queryClient,
    getKey: (team) => team.id,
    queryFn: async () => {
      const { teams } = await teamListQuery.fetchQuery()
      // Server returns nested player1/player2 relations; the collection only
      // keeps the flat row — player names are joined back in via useLiveQuery
      // against playersCollection (see teams.tsx), so a team never goes stale
      // just because a player was renamed elsewhere.
      return teams.map((t) => ({ id: t.id, name: t.name, player1Id: t.player1Id, player2Id: t.player2Id }))
    },
    // Same id-forwarding as players above — keeps optimistic id == server id.
    onInsert: async ({ transaction }) => {
      const { modified } = transaction.mutations[0]
      await teamCreateMutation.fetchMutation({
        id: modified.id,
        name: modified.name,
        player1Id: modified.player1Id,
        player2Id: modified.player2Id,
      })
    },
    onDelete: async ({ transaction }) => {
      const { original } = transaction.mutations[0]
      await teamDeleteMutation.fetchMutation({ id: original.id })
    },
  }),
)

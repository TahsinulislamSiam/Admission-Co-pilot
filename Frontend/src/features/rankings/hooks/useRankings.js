import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { rankingService } from '@/services/rankingService'

/** University ranking queries — shared by the student page and the admin editor. */

export function useRankings(category = 'all') {
  return useQuery({
    queryKey: ['rankings', category],
    queryFn: () => rankingService.list(category),
  })
}

/**
 * QS World University Rankings for Bangladesh.
 *
 * The server refreshes its copy of the QS data once a day, so a six-hour client
 * poll is a cache hit almost every time and still picks up a new edition on the
 * day it is published.
 */
export function useQsRankings() {
  return useQuery({
    queryKey: ['rankings', 'qs'],
    queryFn: () => rankingService.qs(),
    staleTime: 6 * 60 * 60 * 1000,
    refetchInterval: 6 * 60 * 60 * 1000,
    retry: 1,
  })
}

export function useAddRanking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => rankingService.create(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rankings'] }),
  })
}

export function useUpdateRanking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }) => rankingService.update(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rankings'] }),
  })
}

export function useDeleteRanking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => rankingService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rankings'] }),
  })
}

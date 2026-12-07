import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { rankingService } from '@/services/rankingService'

/** University ranking queries — shared by the student page and the admin editor. */

export function useRankings(category = 'all') {
  return useQuery({
    queryKey: ['rankings', category],
    queryFn: () => rankingService.list(category),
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

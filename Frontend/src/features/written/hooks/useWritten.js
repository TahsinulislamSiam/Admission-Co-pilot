import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { writtenService } from '@/services/writtenService'

/** Written exam section queries — papers, my uploads and the admin review list. */

export function useWrittenPapers() {
  return useQuery({
    queryKey: ['written', 'papers'],
    queryFn: () => writtenService.papers(),
  })
}

export function useWrittenPaper(id) {
  return useQuery({
    queryKey: ['written', 'paper', id],
    queryFn: () => writtenService.paper(id),
    enabled: Boolean(id),
  })
}

export function useMyWrittenSubmissions() {
  return useQuery({
    queryKey: ['written', 'submissions', 'mine'],
    queryFn: () => writtenService.submissions(),
  })
}

export function useAllWrittenSubmissions({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['written', 'submissions', 'all'],
    queryFn: () => writtenService.submissions({ all: true }),
    enabled,
  })
}

/** Uploading replaces any previous sheet for the paper, so refresh both lists. */
export function useUploadWrittenAnswer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ paperId, file, note }) => writtenService.upload(paperId, file, note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['written'] })
    },
  })
}

export function useDeleteWrittenSubmission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => writtenService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['written'] }),
  })
}

export function useReviewWrittenSubmission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }) => writtenService.review(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['written'] }),
  })
}

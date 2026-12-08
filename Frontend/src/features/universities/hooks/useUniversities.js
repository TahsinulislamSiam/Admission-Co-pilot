import { useQuery } from '@tanstack/react-query'
import { universityService } from '@/services/universityService'

/** Public university list (FR-2). */
export function usePublicUniversities(includeUnpublished = false) {
  return useQuery({
    queryKey: ['universities', 'public', { includeUnpublished }],
    queryFn: () => universityService.listPublic({ includeUnpublished }),
  })
}

export function usePublicUniversity(id) {
  return useQuery({
    queryKey: ['universities', 'public', id],
    queryFn: () => universityService.getPublic(id),
    enabled: Boolean(id),
  })
}

/** Private university list (FR-3). */
export function usePrivateUniversities(includeUnpublished = false) {
  return useQuery({
    queryKey: ['universities', 'private', { includeUnpublished }],
    queryFn: () => universityService.listPrivate({ includeUnpublished }),
  })
}

export function usePrivateUniversity(id) {
  return useQuery({
    queryKey: ['universities', 'private', id],
    queryFn: () => universityService.getPrivate(id),
    enabled: Boolean(id),
  })
}

/**
 * Live fee check for one university.
 *
 * The server re-reads each university's own fee page at most every 6 hours, so a
 * 30-minute client poll is a cache hit almost every time. Retries stay off: a
 * blocked page will not unblock itself within a page view, and the UI already
 * has the stored estimate to fall back on.
 */
export function usePrivateLiveFee(id) {
  return useQuery({
    queryKey: ['universities', 'private', id, 'live-fees'],
    queryFn: () => universityService.liveFee(id),
    enabled: Boolean(id),
    staleTime: 30 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
    retry: 1,
  })
}

/** Live fee check for every private university (directory-level overview). */
export function usePrivateLiveFees() {
  return useQuery({
    queryKey: ['universities', 'private', 'live-fees'],
    queryFn: () => universityService.liveFees(),
    staleTime: 30 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
    retry: 1,
  })
}

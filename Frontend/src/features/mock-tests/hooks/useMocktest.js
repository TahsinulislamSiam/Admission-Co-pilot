import { useQuery } from '@tanstack/react-query'
import { mocktestService } from '@/services/mocktestService'

export const useCatalog = () =>
  useQuery({
    queryKey: ['mocktest', 'catalog'],
    queryFn: mocktestService.catalog,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  })

export const useMockAttempts = () =>
  useQuery({ queryKey: ['mocktest', 'attempts'], queryFn: mocktestService.attempts })

export const useMockAttempt = (id) =>
  useQuery({ queryKey: ['mocktest', 'attempt', id], queryFn: () => mocktestService.attempt(id), enabled: Boolean(id) })

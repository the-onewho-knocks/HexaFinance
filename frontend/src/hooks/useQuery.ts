import { useQuery as useServerQuery } from '@tanstack/react-query'

export function useQuery<T>(key: string, fetcher: () => Promise<T>, options?: { enabled?: boolean }) {
  const { data, error, isFetching, refetch } = useServerQuery({
    queryKey: [key],
    queryFn: fetcher,
    enabled: options?.enabled !== false,
  })

  return { data: data ?? null, error, loading: isFetching, refetch }
}

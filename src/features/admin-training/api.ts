import { useQuery } from '@tanstack/react-query'
import { adminMeQuery, adminSectionsQuery } from '@/entities/admin/api'

export function useAdminMe() {
  return useQuery(adminMeQuery())
}

export function useAdminSections() {
  return useQuery(adminSectionsQuery())
}

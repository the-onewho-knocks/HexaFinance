import api from '../../../services/axios'
import type { UserProfile } from '../types'

type Account = Omit<UserProfile, 'name'> & { full_name: string }

function toProfile({ full_name, ...account }: Account): UserProfile {
  return { ...account, name: full_name }
}

export const userApi = {
  getProfile: async (userId: string): Promise<UserProfile> => {
    const { data } = await api.get<Account>(`/users/${userId}`)
    return toProfile(data)
  },
  updateProfile: async (userId: string, payload: { name?: string; avatar_url?: string }): Promise<UserProfile> => {
    const { data } = await api.patch<Account>(`/users/${userId}`, { full_name: payload.name, avatar_url: payload.avatar_url })
    return toProfile(data)
  },
}

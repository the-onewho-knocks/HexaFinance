import api from '../../../services/axios'
import type { User } from '../types'

type Account = Omit<User, 'name'> & { full_name: string }
type Session = { token: string; user: Account }

function accountUser({ full_name, ...account }: Account): User {
  return { ...account, name: full_name }
}

async function signIn(path: string, body: object) {
  const { data } = await api.post<Session>(path, body)
  return { token: data.token, user: accountUser(data.user) }
}

export const authApi = {
  login: (email: string, password: string) => signIn('/auth/login', { email, password }),
  register: (name: string, email: string, password: string) => signIn('/auth/register', { name, email, password }),
  googleLogin: (credential: string) => signIn('/auth/google', { id_token: credential }),
  getProfile: async (): Promise<User> => {
    const { data } = await api.get<Account>('/users/me')
    return accountUser(data)
  },
}

import { HardDrive, KeyRound, LayoutDashboard, Settings } from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: 'EdgeVault',
    email: 'Storage workspace',
    avatar: '/avatars/shadcn.jpg',
  },
  teams: [
    { name: 'EdgeVault', logo: HardDrive, plan: 'Storage' },
  ],
  navGroups: [
    {
      title: 'Workspace',
      items: [
        { title: 'Dashboard', url: '/', icon: LayoutDashboard },
        { title: 'Storage', url: '/storage', icon: HardDrive },
        { title: 'API Keys', url: '/api-keys', icon: KeyRound },
      ],
    },
    {
      title: 'Account',
      items: [
        { title: 'Settings', url: '/settings', icon: Settings },
      ],
    },
  ],
}

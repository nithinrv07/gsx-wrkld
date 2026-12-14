import { User } from '@/types/auth-pod';

export const MOCK_USERS: User[] = [
  {
    id: 'usr-1',
    name: 'Nithin R V',
    email: 'nithin@gsx.org',
    image: 'https://github.com/nithinrv07.png',
    githubHandle: 'nithinrv07',
    globalRole: 'Super Admin',
  },
  {
    id: 'usr-2',
    name: 'Shwetha V',
    email: 'shwetha@gsx.org',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    githubHandle: 'shwetha_v',
    globalRole: 'Project Lead',
  },
  {
    id: 'usr-3',
    name: 'Nithyasri R',
    email: 'nithyasri@gsx.org',
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
    githubHandle: 'nithyasri_r',
    globalRole: 'Pod Lead',
  },
  {
    id: 'usr-4',
    name: 'Megha I',
    email: 'megha@gsx.org',
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
    githubHandle: 'megha_i',
    globalRole: 'Contributor',
  },
  {
    id: 'usr-5',
    name: 'Manya',
    email: 'manya@gsx.org',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
    githubHandle: 'manya_dev',
    globalRole: 'Contributor',
  },
];

import type { RouteObject } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { SignInPage } from '@/pages/SignInPage'
import { SignUpPage } from '@/pages/SignUpPage'
import { RequireAuth, RequireGuest, RequirePasswordChange } from '@/routes/guards'

export const routes: RouteObject[] = [
  {
    element: <RequireGuest />,
    children: [
      { path: '/sign-in', element: <SignInPage /> },
      { path: '/sign-up', element: <SignUpPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          // Inside the shell so the player can still sign out while the flag is set.
          { path: '/change-password', element: <ChangePasswordPage /> },
          {
            element: <RequirePasswordChange />,
            children: [
              { index: true, element: <HomePage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]

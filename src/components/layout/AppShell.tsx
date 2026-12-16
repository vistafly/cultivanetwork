import { Outlet } from 'react-router-dom'
import Sidebar, { MobileNav } from './Sidebar'

export default function AppShell() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Sidebar />
      {/* bottom room on mobile for the floating pill */}
      <main className="pb-28 lg:ml-64 lg:pb-0">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:px-8 lg:py-10">
          <Outlet />
        </div>
      </main>
      <MobileNav />
    </div>
  )
}

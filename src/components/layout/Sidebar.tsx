import type { IconType } from 'react-icons'
import {
  IoCalendar,
  IoCalendarOutline,
  IoChatbubbles,
  IoChatbubblesOutline,
  IoCompass,
  IoCompassOutline,
  IoGrid,
  IoGridOutline,
  IoHome,
  IoHomeOutline,
  IoLogoApple,
  IoLogOutOutline,
  IoMoonOutline,
  IoSettingsOutline,
  IoShieldCheckmarkOutline,
  IoSunnyOutline,
} from 'react-icons/io5'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { isAdminUser } from '../../services/adminService'
import Monogram from '../brand/Monogram'
import Avatar from '../common/Avatar'

const APP_STORE_URL = 'https://apps.apple.com/us/app/cultivanetwork/id6754584976'

// Filled icon when active, outline otherwise (the app's tab bar does the same)
const navItems: { to: string; label: string; icon: IconType; active: IconType }[] = [
  { to: '/feed', label: 'Home', icon: IoHomeOutline, active: IoHome },
  { to: '/discover', label: 'Discover', icon: IoCompassOutline, active: IoCompass },
  { to: '/events', label: 'Events', icon: IoCalendarOutline, active: IoCalendar },
  { to: '/messages', label: 'Messages', icon: IoChatbubblesOutline, active: IoChatbubbles },
  { to: '/manage', label: 'Manage', icon: IoGridOutline, active: IoGrid },
]

const profileImage = (p: ReturnType<typeof useAuth>['userProfile']) =>
  p?.profileImages?.profilePicture || p?.profileImages?.logo

function ThemeSwitch() {
  const { resolved, setMode } = useTheme()
  const next = resolved === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className="flex h-9 w-9 items-center justify-center rounded-full text-ink-3 transition hover:bg-surface-2 hover:text-ink"
    >
      {resolved === 'dark' ? <IoSunnyOutline size={18} /> : <IoMoonOutline size={18} />}
    </button>
  )
}

export default function Sidebar() {
  const { user, userProfile, signOut } = useAuth()
  const isAdmin = isAdminUser(user?.email)

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-[15px] transition-colors ${
      isActive ? 'bg-surface text-ink' : 'text-ink-3 hover:bg-surface/60 hover:text-ink'
    }`

  return (
    <aside className="fixed left-0 top-0 z-30 hidden h-screen w-64 flex-col border-r border-line bg-canvas lg:flex">
      <Link to="/feed" className="flex h-20 items-center gap-3 px-6" aria-label="Cultiva Network home">
        <Monogram className="h-9 w-auto" weight={24} />
        <span className="font-display text-xl font-light text-ink">Cultiva</span>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 pt-2" aria-label="Main">
        <ul className="space-y-0.5">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} className={linkClass}>
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden
                      className={`absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-opacity ${
                        isActive ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                    {isActive ? <item.active size={20} /> : <item.icon size={20} />}
                    {item.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
          {isAdmin && (
            <li>
              <NavLink to="/admin" className={linkClass}>
                <IoShieldCheckmarkOutline size={20} />
                Admin
              </NavLink>
            </li>
          )}
        </ul>
      </nav>

      <div className="px-3 pb-3">
        <a
          href={APP_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5 text-ink-2 transition hover:border-line-strong hover:text-ink"
        >
          <IoLogoApple size={20} />
          <span className="text-sm">Get the iPhone app</span>
        </a>
      </div>

      <div className="border-t border-line p-3">
        <NavLink
          to="/profile"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors ${
              isActive ? 'bg-surface' : 'hover:bg-surface/60'
            }`
          }
        >
          <Avatar src={profileImage(userProfile)} size="sm" />
          <span className="min-w-0 flex-1 truncate text-sm text-ink">
            {userProfile?.displayName || userProfile?.businessName || 'Your profile'}
          </span>
        </NavLink>

        <div className="mt-1 flex items-center justify-between px-1">
          <NavLink
            to="/settings"
            aria-label="Settings"
            title="Settings"
            className={({ isActive }) =>
              `flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-surface-2 ${
                isActive ? 'text-ink' : 'text-ink-3 hover:text-ink'
              }`
            }
          >
            <IoSettingsOutline size={18} />
          </NavLink>
          <ThemeSwitch />
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-3 transition hover:bg-danger-soft hover:text-danger"
          >
            <IoLogOutOutline size={18} />
          </button>
        </div>
      </div>
    </aside>
  )
}

/** Mobile: the app's floating glass pill (icons only, the profile as the avatar) */
export function MobileNav() {
  const { userProfile } = useAuth()
  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex h-12 flex-1 items-center justify-center rounded-full transition-colors ${
      isActive ? 'text-ink' : 'text-ink-3 hover:text-ink'
    }`

  return (
    <nav
      aria-label="Main"
      className="pc-fit glass fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center rounded-full px-2 shadow-soft lg:hidden"
    >
      {navItems.map((item) => (
        <NavLink key={item.to} to={item.to} className={itemClass} aria-label={item.label} title={item.label}>
          {({ isActive }) => (isActive ? <item.active size={22} /> : <item.icon size={22} />)}
        </NavLink>
      ))}
      <NavLink to="/profile" className={itemClass} aria-label="Your profile" title="Your profile">
        {({ isActive }) => (
          <span className={`rounded-full p-[2px] ${isActive ? 'ring-2 ring-primary' : ''}`}>
            <Avatar src={profileImage(userProfile)} size="sm" />
          </span>
        )}
      </NavLink>
    </nav>
  )
}

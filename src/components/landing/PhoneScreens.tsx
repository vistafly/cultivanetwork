import { type ReactNode, useEffect, useRef } from 'react'
import type { IconType } from 'react-icons'
import {
  IoArrowRedoOutline,
  IoBookmarkOutline,
  IoBriefcaseOutline,
  IoBusinessOutline,
  IoCalendar,
  IoCalendarOutline,
  IoChatbubbleEllipsesOutline,
  IoChatbubbleOutline,
  IoCheckmarkCircle,
  IoChevronBack,
  IoChevronDown,
  IoChevronForward,
  IoEllipsisHorizontal,
  IoEye,
  IoEyeOutline,
  IoGlobeOutline,
  IoHeart,
  IoHome,
  IoHomeOutline,
  IoListOutline,
  IoLocationOutline,
  IoMap,
  IoMapOutline,
  IoPeopleOutline,
  IoPricetagsOutline,
  IoSearch,
  IoSearchOutline,
  IoSettingsOutline,
  IoShareOutline,
  IoTimeOutline,
} from 'react-icons/io5'
import Contours from '../brand/Contours'
import Monogram from '../brand/Monogram'

// The iPhone app's main tabs, rebuilt for the landing page to look like the app. Every
// measure, colour and label comes from the app's own code (constants/theme.ts dark tokens,
// app/(tabs)/_layout.tsx, network.tsx, manage.tsx, events.tsx), drawn on the app's 390-point canvas
// and scaled into the frame. The businesses, people and events are made up for illustration.
// Two deliberate changes from the app: the selected calendar day and the active Discover pill use dark text, where
// the app's light-on-light colours would be unreadable at this size.

const T = {
  bg: '#000000',
  surface: '#1C1C1E',
  alt: '#2C2C2E',
  text: '#F2F2F7',
  text2: '#A1A1A6',
  text3: '#6E6E73',
  border: '#38383A',
  brand: '#D6D6DB',
  accent: '#4CAF50',
  danger: '#FF453A',
  accentSoft: '#15321A',
  online: '#22C55E',
}
const SF = '-apple-system, "SF Pro Text", "SF Pro Display", system-ui, "Segoe UI", Roboto, sans-serif'
const cover = (n: number) => `/images/landing/cover-${n}.webp`
// the made-up people of the sample businesses (generated images): their profile photos
const person = (k: 'hvac' | 'catering' | 'irrigation' | 'tow') => `/images/landing/people/p-${k}.webp`

type Tab = 'home' | 'map' | 'discover' | 'events'

/** The phone. Its width follows the window: never taller than the space under the header (so a short laptop screen does not hide its top),
 *  never wider than 300 px or 72% of a phone's width; the app's 390-point screens are scaled to whatever width it ends up (--s). */
export function PhoneFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  const screen = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = screen.current
    if (!el) return
    const fit = () => el.style.setProperty('--s', String(el.clientWidth / 390))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div
      className={`relative aspect-[9/19] w-[min(300px,calc((100svh-150px)*0.4737),72vw)] rounded-[46px] border border-white/10 bg-[#050505] p-[9px] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9),inset_0_0_0_1px_rgba(255,255,255,0.04)] ${className}`}
    >
      <div ref={screen} className="relative h-full w-full overflow-hidden rounded-[38px] bg-black [--s:0.7231]">
        {children}
      </div>
    </div>
  )
}

/** the app's 390-point canvas, scaled to the frame's screen (--s, set by PhoneFrame from its width) */
function Canvas({ children, bg = T.bg }: { children: ReactNode; bg?: string }) {
  return (
    <div
      className="absolute left-0 top-0 origin-top-left overflow-hidden"
      style={{ width: 390, height: 852, transform: 'scale(var(--s))', fontFamily: SF, background: bg, color: T.text }}
    >
      {children}
    </div>
  )
}

function StatusBar() {
  return (
    <div className="relative flex h-[47px] items-center justify-between px-[30px] pt-[6px] text-[17px] font-semibold text-white">
      <span>9:41</span>
      <span className="absolute left-1/2 top-[11px] h-[34px] w-[124px] -translate-x-1/2 rounded-full bg-black" aria-hidden />
      <span className="flex items-center gap-[6px]" aria-hidden>
        <svg width="18" height="12" viewBox="0 0 18 12" fill="white">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="white">
          <path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0L8 11.5Zm-4.2-4.3L2.4 5.8a8 8 0 0 1 11.2 0l-1.4 1.4a6 6 0 0 0-8.4 0ZM.6 4 0 3.4a11.3 11.3 0 0 1 16 0l-.6.6-1 1A9.7 9.7 0 0 0 1.6 5L.6 4Z" />
        </svg>
        <span className="relative inline-block h-[12px] w-[25px] rounded-[4px] border border-white/50 p-[1.5px]">
          <span className="block h-full w-[78%] rounded-[2px] bg-white" />
        </span>
      </span>
    </div>
  )
}

/** the floating glass tab bar (app/(tabs)/_layout.tsx): 342 x 64, radius 32, 24 in from the sides */
function TabBar({ active }: { active: Tab }) {
  const items: { key: Tab; label: string; on: IconType; off: IconType }[] = [
    { key: 'home', label: 'Home', on: IoHome, off: IoHomeOutline },
    { key: 'map', label: 'Scan', on: IoMap, off: IoMapOutline },
    { key: 'discover', label: 'Discover', on: IoEye, off: IoEyeOutline },
    { key: 'events', label: 'Events', on: IoCalendar, off: IoCalendarOutline },
  ]
  return (
    <div
      className="absolute left-[24px] right-[24px] flex h-[64px] items-start justify-around rounded-[32px] pt-[8px]"
      style={{ bottom: 42, background: 'rgba(22,22,24,0.9)', border: '0.5px solid rgba(255,255,255,0.12)' }}
    >
      {items.map(({ key, label, on: On, off: Off }) => {
        const isOn = key === active
        const Icon = isOn ? On : Off
        return (
          <span key={key} className="flex flex-col items-center" style={{ color: isOn ? T.brand : T.text3 }}>
            <Icon size={28} />
            <span className="text-[10px]">{label}</span>
          </span>
        )
      })}
      <span className="relative mt-[-2px] h-[44px] w-[44px] rounded-full opacity-50">
        <span className="flex h-full w-full items-center justify-center rounded-full bg-[#3a3a3c] text-[15px] font-semibold text-[#d6d6db]">RM</span>
        <span className="absolute bottom-0 right-0 h-[10px] w-[10px] rounded-full" style={{ background: T.online, border: '1.5px solid rgba(0,0,0,0.55)' }} />
      </span>
    </div>
  )
}

/** A 2-option or 3-option segmented toggle, the app's shared pattern (icon + label, active on surface in brand) */
function Toggle({
  items,
  py,
  radius,
  gap,
  px,
  size = 15,
  iconColor,
}: {
  items: { icon: IconType; label: string; active?: boolean; badge?: string }[]
  py: number
  radius: number
  gap: number
  px: number
  size?: number
  iconColor?: string
}) {
  return (
    <div className="flex" style={{ gap, paddingLeft: px, paddingRight: px, paddingBottom: 10 }}>
      {items.map(({ icon: Icon, label, active, badge }) => (
        <span
          key={label}
          className="flex flex-1 items-center justify-center gap-[6px] whitespace-nowrap"
          style={{
            paddingTop: py,
            paddingBottom: py,
            borderRadius: radius,
            background: active ? T.surface : T.alt,
            color: active ? T.brand : T.text2,
            fontSize: size,
            fontWeight: active ? 600 : 500,
            boxShadow: active ? '0 1px 2px rgba(0,0,0,0.4)' : undefined,
          }}
        >
          <Icon size={18} color={iconColor} />
          {label}
          {badge && (
            <span className="flex h-[20px] min-w-[20px] items-center justify-center rounded-[10px] px-[5px] text-[12px] font-semibold text-black" style={{ background: T.brand }}>
              {badge}
            </span>
          )}
        </span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Home (network.tsx)

const stories = [
  { name: 'Ironline', img: person('hvac') },
  { name: 'Juniper Kitchen', img: person('catering') },
  { name: 'Bramble Creek', img: person('irrigation') },
  { name: 'Northgate', img: person('tow') },
]

function HomeScreen() {
  return (
    <Canvas>
      <StatusBar />
      {/* header: quick action, the logo, search */}
      <div className="flex items-center justify-between" style={{ margin: 8, marginTop: 3, padding: '8px 15px' }}>
        <span className="w-[80px]" style={{ color: T.brand }}>
          <IoSettingsOutline size={30} />
        </span>
        <Monogram className="h-[45px] w-auto" weight={22} />
        <span className="flex w-[80px] justify-end">
          <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full" style={{ background: T.alt, color: T.brand }}>
            <IoSearch size={26} />
          </span>
        </span>
      </div>
      <div style={{ marginTop: -11 }}>
        <Toggle
          py={10}
          radius={20}
          gap={15}
          px={20}
          items={[
            { icon: IoGlobeOutline, label: 'Network', active: true },
            { icon: IoPeopleOutline, label: 'Connections', badge: '24' },
          ]}
        />
      </div>
      {/* stories */}
      <div className="overflow-hidden rounded-[12px]" style={{ background: T.surface, margin: '0 16px 10px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)' }}>
        <div className="flex" style={{ padding: '10px 8px 7px' }}>
          <span className="flex w-[72px] shrink-0 flex-col items-center px-[6px] py-[4px]">
            <span
              className="mt-[6px] h-[52px] w-[52px]"
              style={{
                background: T.brand,
                WebkitMask: 'url(/images/landing/add-story-icon.png) center / contain no-repeat',
                mask: 'url(/images/landing/add-story-icon.png) center / contain no-repeat',
              }}
            />
            <span className="mt-[8px] text-[11px] font-medium" style={{ color: T.text2 }}>
              Add Story
            </span>
          </span>
          {stories.map((s) => (
            <span key={s.name} className="flex w-[80px] shrink-0 flex-col items-center p-[8px]">
              <img src={s.img} alt="" className="h-[64px] w-[64px] rounded-full object-cover" style={{ boxShadow: '0 3px 8px rgba(0,0,0,0.4)' }} />
              <span className="mt-[6px] max-w-[68px] truncate text-[11px] font-medium">{s.name}</span>
            </span>
          ))}
        </div>
      </div>
      {/* a post */}
      <article className="rounded-[12px] p-[16px]" style={{ background: T.surface, margin: '0 15px 16px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        <header className="mb-[12px] flex items-start">
          <span className="relative mr-[12px] shrink-0">
            <span className="block rounded-full p-[3px]" style={{ background: 'linear-gradient(45deg,#4CAF50,#2E7D32,#1B5E20)', boxShadow: '0 0 6px rgba(76,175,80,0.35)' }}>
              <img src={person('hvac')} alt="" className="block h-[48px] w-[48px] rounded-full object-cover" />
            </span>
            <span className="absolute bottom-[3px] right-[3px] h-[12px] w-[12px] rounded-full" style={{ background: T.online, border: `1.8px solid ${T.surface}` }} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="mb-[1px] flex items-center text-[16px] font-semibold">
              Ironline Mechanical
              <IoCheckmarkCircle size={16} color={T.brand} className="ml-[4px]" />
            </span>
            <span className="ml-[1px] block text-[13px]" style={{ color: T.text2, marginBottom: 2.8 }}>
              HVAC Contractor
            </span>
            <span className="block text-[12px]" style={{ color: T.text3 }}>
              2h ago
            </span>
          </span>
          <span className="p-[4px]" style={{ color: T.text2 }}>
            <IoEllipsisHorizontal size={20} />
          </span>
        </header>
        <p className="ml-[8px] text-[18px] leading-[22px]" style={{ marginTop: 6, marginBottom: 10 }}>
          Rooftop units are in at the Clovis medical plaza. Thanks to Granite Line Hauling for a smooth crane day.
        </p>
        <img src="/images/landing/people/post-hvac.webp" alt="" className="mb-[12px] h-[464px] w-full object-cover object-[50%_30%]" />
        <footer className="flex items-center justify-between pt-[12px]" style={{ borderTop: `1px solid ${T.alt}`, color: T.text2 }}>
          {[
            { icon: IoHeart, n: '48', color: T.danger },
            { icon: IoChatbubbleOutline, n: '6' },
            { icon: IoArrowRedoOutline, n: '3' },
            { icon: IoBookmarkOutline },
          ].map(({ icon: Icon, n, color }, i) => (
            <span key={i} className="flex items-center rounded-[8px] p-[8px]">
              <Icon size={20} color={color} />
              {n && <span className="ml-[6px] text-[14px] font-medium">{n}</span>}
            </span>
          ))}
        </footer>
      </article>
      <TabBar active="home" />
    </Canvas>
  )
}

// ---------------------------------------------------------------- Discover (manage.tsx)

const businesses = [
  { name: 'Ironline Mechanical', initials: 'IM', industry: 'HVAC', town: 'Clovis', about: 'Commercial heating and cooling: installs, service plans and rooftop units.', tags: ['Rooftop units', 'Service plans', 'Ductwork'], photo: person('hvac'), tone: ['#2c4a5e', '#0f1a22'] },
  { name: 'Juniper Kitchen', initials: 'JK', industry: 'Food Services', town: 'Fresno', about: 'Catering for job-site lunches, offices and events up to 400.', tags: ['Catering', 'Events'], photo: person('catering'), tone: ['#5e3f2c', '#1f140e'] },
  { name: 'Bramble Creek Irrigation', initials: 'BC', industry: 'Irrigation Services/Supply', town: 'Fresno', about: 'Drip and sprinkler design, installs and system checks.', tags: ['Drip', 'Pumps', 'Filtration'], photo: person('irrigation'), tone: ['#355a33', '#111c10'] },
  { name: 'Northgate Tire & Tow', initials: 'NT', industry: 'Tow Services', town: 'Madera', about: 'Fleet tires, roadside service and 24-hour towing.', tags: ['Fleet', 'Roadside'], photo: person('tow'), tone: ['#5e4a22', '#1d170b'] },
]

function BusinessCard({ b }: { b: (typeof businesses)[number] }) {
  return (
    <div className="mb-[10px] overflow-hidden rounded-[12px]" style={{ background: '#f3f3f369', boxShadow: '0 2px 6px rgba(0,0,0,0.1)' }}>
      {/* the cover: the brand's contour lines over a dark gradient in the trade's own colour */}
      <div className="relative h-[70px] w-full overflow-hidden" style={{ background: `radial-gradient(120% 140% at 85% 0%, ${b.tone[0]} 0%, ${b.tone[1]} 70%)` }}>
        <Contours className="absolute inset-0 h-full w-full text-white/40" width={356} height={140} cx={300} cy={20} rings={9} step={22} />
      </div>
      <span className="relative ml-[10px] mb-[3px] mt-[-25px] flex h-[45px] w-[45px] overflow-hidden rounded-[14px]" style={{ background: '#4b4b4bd2', boxShadow: `0 0 0 2px ${T.surface}` }}>
        <img src={b.photo} alt="" className="h-full w-full object-cover" />
        <span className="absolute -right-[4px] bottom-[4px] rounded-[10px] p-[2px]" style={{ background: T.surface }}>
          <IoCheckmarkCircle size={14} color={T.brand} />
        </span>
      </span>
      <div className="ml-[10px] pr-[8px] pt-[4px] pb-[8px]">
        <p className="truncate text-[14px] font-bold">{b.name}</p>
        <p className="mb-[3px] min-h-[15px] truncate text-[11px] font-semibold" style={{ color: T.brand }}>
          {b.industry}
        </p>
        <p className="mb-[4px] flex items-center text-[11px]" style={{ color: T.text2 }}>
          <IoLocationOutline size={12} />
          <span className="ml-[3px]">{b.town}, CA</span>
        </p>
        <p className="line-clamp-2 min-h-[30px] text-[11px] leading-[15px]" style={{ color: T.text2 }}>
          {b.about}
        </p>
        <p className="mt-[4px] flex min-h-[22px] flex-wrap items-center">
          {b.tags.slice(0, 2).map((t) => (
            <span key={t} className="mb-[4px] mr-[4px] rounded-[8px] px-[6px] py-[2px] text-[10px] font-medium" style={{ background: T.accentSoft, color: T.brand }}>
              {t}
            </span>
          ))}
          {b.tags.length > 2 && (
            <span className="mb-[4px] text-[10px]" style={{ color: T.text3 }}>
              +{b.tags.length - 2}
            </span>
          )}
        </p>
      </div>
      <div className="flex items-center justify-center py-[8px]" style={{ borderTop: `1px solid ${T.border}`, background: 'rgba(46,125,50,0.05)', color: T.brand }}>
        <IoChatbubbleEllipsesOutline size={14} />
        <span className="ml-[5px] text-[12px] font-semibold">Messages</span>
      </div>
    </div>
  )
}

function DiscoverScreen() {
  return (
    <Canvas>
      <StatusBar />
      <div className="pt-[6px]">
        <div className="pb-[5px]">
          <Toggle
            py={16}
            radius={30}
            gap={8}
            px={8}
            iconColor="#666655"
            items={[
              { icon: IoEyeOutline, label: 'Discover', active: true },
              { icon: IoSettingsOutline, label: 'Manage' },
            ]}
          />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 top-[126px]" style={{ background: T.surface }}>
        <div className="flex items-center gap-[8px] px-[16px] pt-[10px] pb-[8px]">
          {[
            { icon: IoBusinessOutline, label: 'Businesses', active: true },
            { icon: IoPricetagsOutline, label: 'Products & Services' },
          ].map(({ icon: Icon, label, active }) => (
            <span
              key={label}
              className="flex flex-1 items-center justify-center gap-[6px] whitespace-nowrap rounded-[10px] px-[12px] py-[9px] text-[14px] font-semibold"
              style={active ? { background: T.accentSoft, border: `1px solid ${T.brand}`, color: T.brand } : { background: T.alt, color: T.text2 }}
            >
              <Icon size={16} />
              {label}
            </span>
          ))}
          <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full" style={{ background: T.alt, color: T.brand }}>
            <IoSearch size={20} />
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-[10px] px-[12px] pt-[10px]">
          {businesses.map((b) => (
            <BusinessCard key={b.name} b={b} />
          ))}
        </div>
        <span className="absolute right-[14px] rounded-[16px] px-[12px] py-[7px] text-[12px] font-semibold text-white" style={{ bottom: 114 + 34 - 34, background: 'rgba(0,0,0,0.72)' }}>
          4 businesses
        </span>
      </div>
      <TabBar active="discover" />
    </Canvas>
  )
}

// ---------------------------------------------------------------- Events (events.tsx)

// December 2026 starts on a Tuesday
const DEC_START = 2
const eventDays = new Set([4, 11, 18])

function EventCard({ title, when, where, map, about, host }: { title: string; when: string; where: string; map: string; about: string; host: string }) {
  return (
    <div className="my-[4px] rounded-[10px] p-[10px]" style={{ background: T.surface, boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
      <p className="line-clamp-2 text-[14px] font-semibold leading-[18px]">{title}</p>
      <p className="mt-[4px] flex items-center gap-[3px] text-[11px]" style={{ color: T.text2 }}>
        <IoTimeOutline size={12} />
        {when}
      </p>
      <p className="mt-[3px] flex items-center gap-[3px] text-[11px]" style={{ color: T.text2 }}>
        <IoLocationOutline size={12} />
        {where}
      </p>
      <div className="relative my-[8px] h-[100px] overflow-hidden rounded-[12px]">
        <img src={map} alt="" className="h-full w-full object-cover" />
        <IoLocationOutline size={22} color="#FF453A" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full" />
      </div>
      <p className="truncate text-[12px] leading-[16px]" style={{ color: T.text2 }}>
        {about}
      </p>
      <div className="mt-[6px] flex items-center justify-between pt-[6px]" style={{ borderTop: `1px solid ${T.border}` }}>
        <span className="flex min-w-0 items-center gap-[5px]">
          <span className="h-[20px] w-[20px] shrink-0 rounded-full" style={{ background: '#5d7a4c' }} />
          <span className="truncate text-[11px] font-medium" style={{ color: T.text2 }}>
            {host}
          </span>
        </span>
        <span className="flex items-center gap-[6px]" style={{ color: T.text2 }}>
          <IoBookmarkOutline size={15} />
          <IoShareOutline size={15} />
        </span>
      </div>
    </div>
  )
}

function EventsScreen() {
  const cells = Array.from({ length: 35 }, (_, i) => i - DEC_START + 1)
  return (
    <Canvas>
      <StatusBar />
      <div className="pt-[6px]">
        <Toggle
          py={10}
          radius={20}
          gap={10}
          px={20}
          size={13}
          items={[
            { icon: IoGlobeOutline, label: 'All Events', active: true },
            { icon: IoPeopleOutline, label: 'Connections' },
            { icon: IoBookmarkOutline, label: 'Saved Events' },
          ]}
        />
      </div>
      {/* calendar */}
      <div className="rounded-[16px] p-[14px]" style={{ background: T.surface, margin: '8px 16px 0', border: `1px solid ${T.border}` }}>
        <div className="mb-[6px] flex items-center justify-between pb-[12px]" style={{ borderBottom: `0.5px solid ${T.border}` }}>
          <span className="rounded-[20px] p-[8px]" style={{ background: T.alt }}>
            <IoChevronBack size={20} />
          </span>
          <span className="flex gap-[6px]">
            {['December', '2026'].map((t) => (
              <span key={t} className="flex items-center gap-[4px] rounded-[8px] px-[10px] py-[5px] text-[16px] font-bold tracking-[0.3px]" style={{ background: T.alt }}>
                {t}
                <IoChevronDown size={14} />
              </span>
            ))}
          </span>
          <span className="rounded-[20px] p-[8px]" style={{ background: T.alt }}>
            <IoChevronForward size={20} />
          </span>
        </div>
        <div className="grid grid-cols-7 text-center">
          {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d) => (
            <span key={d} className="py-[6px] text-[11px] font-bold tracking-[0.5px]" style={{ color: T.text2 }}>
              {d}
            </span>
          ))}
          {cells.map((n, i) => {
            const inMonth = n >= 1 && n <= 31
            const selected = n === 4
            return (
              <span
                key={i}
                className="relative m-[1.5px] flex min-h-[40px] items-center justify-center rounded-[10px] text-[14px]"
                style={selected ? { background: T.brand, color: '#000', fontWeight: 800 } : { fontWeight: 500, opacity: inMonth ? 1 : 0 }}
              >
                {inMonth ? n : ''}
                {inMonth && eventDays.has(n) && (
                  <span className="absolute bottom-[4px] h-[5px] w-[5px] rounded-full" style={{ background: selected ? T.surface : '#4f8a5e' }} />
                )}
              </span>
            )
          })}
        </div>
      </div>
      {/* filters */}
      <div className="px-[16px] py-[8px]">
        <div className="mb-[8px] flex gap-[8px]">
          <span className="flex h-[40px] flex-1 items-center gap-[8px] rounded-[10px] px-[12px] text-[14px]" style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text3 }}>
            <IoSearchOutline size={18} />
            Search events...
          </span>
          <span className="flex h-[40px] w-[40px] items-center justify-center rounded-[10px]" style={{ border: `1px solid ${T.border}`, color: T.text2 }}>
            <IoListOutline size={18} />
          </span>
        </div>
        <div className="flex gap-[6px]">
          {[
            { icon: IoBriefcaseOutline, label: 'All Industries' },
            { icon: IoLocationOutline, label: 'All Cities' },
          ].map(({ icon: Icon, label }) => (
            <span key={label} className="flex items-center gap-[4px] rounded-[18px] px-[10px] py-[8px] text-[14px]" style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text2 }}>
              <Icon size={15} />
              {label}
              <IoChevronDown size={12} />
            </span>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-[6px] px-[20px] py-[10px]" style={{ background: T.alt }}>
        <IoCalendarOutline size={16} color={T.brand} />
        <span className="text-[15px] font-semibold">Thursday, Dec 4</span>
        <span className="text-[13px]" style={{ color: T.text3 }}>
          (2)
        </span>
      </div>
      <div className="grid grid-cols-2 gap-[8px] px-[10px]">
        <EventCard title="Trades and services breakfast mixer" when="12/4/2026 7:30 – 9:00 AM" where="Fresno, CA" map={cover(7)} about="Meet the contractors and suppliers near you." host="Ironline Mechanical" />
        <EventCard title="Small business tax workshop" when="12/4/2026 1:00 – 3:00 PM" where="Clovis, CA" map={cover(8)} about="Year-end planning for owners and sole traders." host="Juniper Kitchen" />
      </div>
      <TabBar active="events" />
    </Canvas>
  )
}

// ---------------------------------------------------------------- the iPhone home screen

/** The iPhone's home screen: the real Cultiva icon (the app's own icon.png) among quiet shapes standing in for other
 *  apps (no other company's icons). data-app-icon is where the app opens from. */
export function IosHome() {
  const shapes = ['#2a3326', '#33302a', '#2b3136', '#352c2a', '#2d332b', '#30302f', '#2b2f35', '#363128', '#2f3529', '#332d33', '#2a3230', '#2e2c33']
  return (
    <Canvas bg="radial-gradient(120% 80% at 30% 10%, #2c3a26 0%, #151a12 55%, #0b0d09 100%)">
      <StatusBar />
      <div className="mt-[30px] grid grid-cols-4 gap-x-[29px] gap-y-[28px] px-[27px]">
        {shapes.slice(0, 5).map((c) => (
          <span key={c} className="aspect-square rounded-[22%] opacity-80" style={{ background: c }} />
        ))}
        <span className="relative flex flex-col items-center gap-[6px]">
          <span data-tap className="pointer-events-none absolute left-1/2 top-[31px] h-[96px] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white/80 opacity-0" />
          <img data-app-icon src="/images/landing/app-icon.png" alt="" className="aspect-square w-full rounded-[22%] shadow-[0_8px_24px_rgba(0,0,0,0.45)]" />
          <span className="text-[12px] text-white">Cultiva</span>
        </span>
        {shapes.slice(5).map((c) => (
          <span key={c} className="aspect-square rounded-[22%] opacity-80" style={{ background: c }} />
        ))}
      </div>
      <div className="absolute inset-x-[12px] bottom-[12px] grid h-[92px] grid-cols-4 items-center gap-[29px] rounded-[34px] bg-white/[0.14] px-[15px]">
        {['#2d3a2a', '#353129', '#2b3237', '#342b2c'].map((c) => (
          <span key={c} className="aspect-square rounded-[22%]" style={{ background: c }} />
        ))}
      </div>
    </Canvas>
  )
}

export const appScreens: { key: Exclude<Tab, 'map'>; title: string; text: string; Screen: () => React.JSX.Element }[] = [
  {
    key: 'home',
    title: 'See what the region is working on',
    text: 'Posts, stories and job updates from the businesses and people you follow, or from the whole network.',
    Screen: HomeScreen,
  },
  {
    key: 'discover',
    title: 'Find the right business nearby',
    text: 'Search by industry, sector and distance. Every listing shows its services, prices and reviews, and you can message them directly.',
    Screen: DiscoverScreen,
  },
  {
    key: 'events',
    title: 'Know what’s on this month',
    text: 'Mixers, workshops, open houses and trade shows on a calendar. RSVP, save the ones you like and see who else is going.',
    Screen: EventsScreen,
  },
]

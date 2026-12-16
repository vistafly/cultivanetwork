import { useState } from 'react'
import {
  IoLogOutOutline,
  IoPersonOutline,
  IoShieldOutline,
  IoLanguageOutline,
  IoCheckmarkOutline,
  IoChevronForwardOutline,
  IoContrastOutline,
} from 'react-icons/io5'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { type ThemeMode, useTheme } from '../contexts/ThemeContext'

const themeModes: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
]

const languages = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Espanol' },
  { code: 'ar', label: 'Arabic' },
  { code: 'zh', label: 'Chinese' },
]

export default function Settings() {
  const { user, userProfile, updateProfile, signOut } = useAuth()
  const theme = useTheme()
  const [showPrivacy, setShowPrivacy] = useState(false)
  const [showLanguage, setShowLanguage] = useState(false)
  const [isPublic, setIsPublic] = useState(
    userProfile?.privacySettings?.profileVisibility !== 'private'
  )
  const [selectedLang, setSelectedLang] = useState('en')

  const handlePrivacyToggle = async () => {
    const newIsPublic = !isPublic
    setIsPublic(newIsPublic)
    try {
      await updateProfile({
        privacySettings: {
          ...userProfile?.privacySettings,
          profileVisibility: newIsPublic ? 'public' : 'private',
        },
      } as any)
    } catch (err) {
      setIsPublic(!newIsPublic) // revert
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-display mb-8 text-4xl font-light text-ink">Settings</h1>

      <div className="space-y-3">
        <Link
          to="/profile/edit"
          className="flex items-center justify-between rounded-2xl border border-line bg-surface p-4 transition hover:border-line-strong"
        >
          <div className="flex items-center gap-4">
            <IoPersonOutline size={22} className="text-ink-3" />
            <div>
              <p className="text-sm font-medium text-ink">Edit Profile</p>
              <p className="text-xs text-ink-3">Update your profile information</p>
            </div>
          </div>
          <IoChevronForwardOutline size={18} className="text-ink-4" />
        </Link>

        {/* Privacy */}
        <button
          onClick={() => setShowPrivacy(!showPrivacy)}
          className="flex w-full items-center justify-between rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-line-strong"
        >
          <div className="flex items-center gap-4">
            <IoShieldOutline size={22} className="text-ink-3" />
            <div>
              <p className="text-sm font-medium text-ink">Privacy</p>
              <p className="text-xs text-ink-3">Manage your privacy settings</p>
            </div>
          </div>
          <IoChevronForwardOutline
            size={18}
            className={`text-ink-4 transition ${showPrivacy ? 'rotate-90' : ''}`}
          />
        </button>
        {showPrivacy && (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-ink">Public Profile</p>
                <p className="text-xs text-ink-3">
                  Allow anyone to see your profile
                </p>
              </div>
              <button
                onClick={handlePrivacyToggle}
                className={`relative h-6 w-11 rounded-full transition ${
                  isPublic ? 'bg-primary' : 'bg-surface-3'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                    isPublic ? 'left-5.5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* Appearance (same choices as the app) */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-4">
            <IoContrastOutline size={22} className="text-ink-3" />
            <p className="text-sm font-medium text-ink">Appearance</p>
          </div>
          <div role="radiogroup" aria-label="Appearance" className="flex rounded-full bg-surface-2 p-1">
            {themeModes.map(({ mode, label }) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={theme.mode === mode}
                onClick={() => theme.setMode(mode)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  theme.mode === mode ? 'bg-surface text-ink shadow-soft' : 'text-ink-3 hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Language */}
        <button
          onClick={() => setShowLanguage(!showLanguage)}
          className="flex w-full items-center justify-between rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-line-strong"
        >
          <div className="flex items-center gap-4">
            <IoLanguageOutline size={22} className="text-ink-3" />
            <div>
              <p className="text-sm font-medium text-ink">Language</p>
              <p className="text-xs text-ink-3">
                {languages.find((l) => l.code === selectedLang)?.label || 'English'}
              </p>
            </div>
          </div>
          <IoChevronForwardOutline
            size={18}
            className={`text-ink-4 transition ${showLanguage ? 'rotate-90' : ''}`}
          />
        </button>
        {showLanguage && (
          <div className="rounded-2xl border border-line bg-surface p-2">
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  setSelectedLang(lang.code)
                  localStorage.setItem('@CultivateApp:language', lang.code)
                }}
                className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm text-ink-2 transition hover:bg-surface-2"
              >
                {lang.label}
                {selectedLang === lang.code && (
                  <IoCheckmarkOutline size={18} className="text-primary" />
                )}
              </button>
            ))}
          </div>
        )}

        <div className="border-t border-line pt-3">
          <p className="mb-2 px-1 text-xs text-ink-4">Signed in as {user?.email}</p>
          <button
            onClick={signOut}
            className="flex w-full items-center gap-4 rounded-2xl border border-danger/40 bg-surface p-4 text-danger transition hover:bg-danger-soft"
          >
            <IoLogOutOutline size={22} />
            <p className="text-sm font-medium">Sign Out</p>
          </button>
        </div>

        <div className="pt-4 text-center">
          <div className="flex justify-center gap-3 text-xs text-ink-4">
            <a href="/privacy-policy.html" className="hover:text-ink-2">
              Privacy Policy
            </a>
            <span>|</span>
            <a href="/terms-of-service.html" className="hover:text-ink-2">
              Terms of Service
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

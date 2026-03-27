import { ProgrammingLanguage } from '../types'
import { LANGUAGES } from '../config/languages'

interface LanguageSelectorProps {
  selectedLanguage: ProgrammingLanguage
  onLanguageChange: (language: ProgrammingLanguage) => void
  disabled?: boolean
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  selectedLanguage,
  onLanguageChange,
  disabled = false,
}) => {
  const languages = Object.values(LANGUAGES)

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-semibold text-gray-300">Programming Language</label>
      <select
        value={selectedLanguage}
        onChange={(e) => onLanguageChange(e.target.value as ProgrammingLanguage)}
        disabled={disabled}
        className="px-4 py-2 bg-gray-800 border border-gray-600 text-white rounded-lg focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {languages.map((lang) => (
          <option key={lang.language} value={lang.language}>
            {lang.icon} {lang.displayName}
          </option>
        ))}
      </select>
    </div>
  )
}

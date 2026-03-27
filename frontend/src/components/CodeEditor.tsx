import { lazy, Suspense, useState, useCallback } from 'react'
import { ProgrammingLanguage } from '../types'
import { getLanguageConfig } from '../config/languages'
import { useEditorStore } from '../store/editor.store'

const Editor = lazy(() => import('@monaco-editor/react'))

interface CodeEditorProps {
  value: string
  language: ProgrammingLanguage
  onChange: (code: string) => void
  theme?: 'light' | 'dark'
  height?: string
  readOnly?: boolean
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  language,
  onChange,
  theme = 'dark',
  height = '500px',
  readOnly = false,
}) => {
  const { fontSize, setFontSize } = useEditorStore()
  const [isEditorReady, setIsEditorReady] = useState(false)
  const langConfig = getLanguageConfig(language)

  const handleEditorChange = useCallback((newValue: string | undefined) => {
    if (newValue !== undefined) {
      onChange(newValue)
    }
  }, [onChange])

  const handleEditorMount = useCallback(() => {
    setIsEditorReady(true)
  }, [])

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 rounded-t-lg border border-gray-700">
        <div className="flex items-center gap-2">
          <span className="text-xl">{langConfig.icon}</span>
          <span className="text-gray-300">{langConfig.displayName}</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-400">Font Size:</label>
            <input
              type="range"
              min="10"
              max="24"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-24"
            />
            <span className="text-sm text-gray-400 w-8">{fontSize}px</span>
          </div>

          <button
            onClick={() => {
              const textarea = document.createElement('textarea')
              textarea.value = value
              document.body.appendChild(textarea)
              textarea.select()
              document.execCommand('copy')
              document.body.removeChild(textarea)
            }}
            className="px-3 py-1 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded transition"
            title="Copy code to clipboard"
          >
            Copy
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 border border-gray-700 rounded-b-lg overflow-hidden bg-gray-900">
        <Suspense fallback={<div className="p-4 text-gray-400">Loading editor...</div>}>
          <Editor
            height={height}
            language={langConfig.monacoId}
            value={value}
            onChange={handleEditorChange}
            onMount={handleEditorMount}
            theme={theme === 'dark' ? 'vs-dark' : 'vs'}
            options={{
              minimap: { enabled: false },
              fontSize,
              wordWrap: 'on',
              automaticLayout: true,
              scrollBeyondLastLine: false,
              readOnly,
              tabSize: 2,
              insertSpaces: true,
              folding: true,
              lineNumbers: 'on',
              formatOnPaste: true,
            }}
            loading={<div className="p-4 text-gray-400">Initializing editor...</div>}
          />
        </Suspense>
      </div>

      {/* Status Bar */}
      <div className="px-4 py-2 bg-gray-800 border border-gray-700 border-t-0 rounded-b-lg text-sm text-gray-400 flex justify-between">
        <span>{value.split('\n').length} lines</span>
        <span>{value.length} characters</span>
        <span className={isEditorReady ? 'text-green-400' : 'text-yellow-400'}>
          {isEditorReady ? '✓ Ready' : '⏳ Loading'}
        </span>
      </div>
    </div>
  )
}

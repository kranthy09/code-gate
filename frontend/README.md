# CodeGate Frontend - Interview Platform UI

Modern React-based frontend for the CodeGate interview platform with integrated Piston code execution.

## 🚀 Features

- **Monaco Editor Integration**: Full-featured code editor with syntax highlighting
- **Multi-Language Support**: Python, JavaScript, TypeScript, Java, Go, C++, C, Rust, Kotlin, Swift
- **Test Case Visualization**: Interactive test case runner with pass/fail indicators
- **Real-time Results**: Immediate feedback on code execution
- **Submission History**: Track all past submissions with details
- **Collaborative Whiteboard**: Draw and annotate during interviews
- **Dark Mode**: Eye-friendly dark theme by default
- **Responsive Design**: Works on desktop and tablet

## 📁 Project Structure

```
frontend/
├── src/
│   ├── components/          # React components
│   │   ├── CodeEditor.tsx
│   │   ├── LanguageSelector.tsx
│   │   ├── TestCaseViewer.tsx
│   │   ├── ResultsPanel.tsx
│   │   ├── SubmissionHistory.tsx
│   │   ├── Whiteboard.tsx
│   │   └── InterviewIDE.tsx (main component)
│   ├── hooks/               # Custom React hooks
│   │   ├── useCodeSubmit.ts
│   │   └── useFetchSubmissions.ts
│   ├── services/            # API integration
│   │   └── api.service.ts
│   ├── store/               # State management (Zustand)
│   │   └── editor.store.ts
│   ├── config/              # Configuration
│   │   └── languages.ts
│   ├── types/               # TypeScript types
│   │   └── index.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
└── index.html
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js 16+
- npm or yarn

### Installation

```bash
cd frontend
npm install
```

### Configuration

Create a `.env.local` file:

```bash
cp .env.example .env.local
```

Update with your backend URL:
```env
VITE_API_URL=http://localhost:3000
```

### Development

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

Output will be in the `dist/` directory.

## 🔌 API Integration

The frontend communicates with the CodeGate backend via REST API:

### Code Submission
```javascript
POST /sessions/:sessionId/code-submissions
{
  questionId: string (UUID)
  language: ProgrammingLanguage
  code: string
}
```

### Get Submissions
```javascript
GET /sessions/:sessionId/code-submissions
```

### Get Test Cases
```javascript
GET /stages/:stageId/questions/:questionId/test-cases
```

### Whiteboard
```javascript
GET /sessions/:sessionId/whiteboard
PUT /sessions/:sessionId/whiteboard
  { canvas_data: object }
```

## 🧩 Component API

### InterviewIDE
Main component that integrates all IDE features.

```tsx
<InterviewIDE
  sessionId="string"
  stageId="string"
  questionId="string"
  title="CodeGate Interview"
/>
```

### CodeEditor
Monaco Editor with syntax highlighting.

```tsx
<CodeEditor
  value={code}
  language="PYTHON"
  onChange={(code) => {}}
  theme="dark"
  height="500px"
/>
```

### LanguageSelector
Dropdown for selecting programming language.

```tsx
<LanguageSelector
  selectedLanguage="PYTHON"
  onLanguageChange={(lang) => {}}
/>
```

### TestCaseViewer
Shows test cases with execution results.

```tsx
<TestCaseViewer
  testCases={testCases}
  testResults={testResults}
  isLoading={false}
/>
```

### Whiteboard
Collaborative drawing canvas.

```tsx
<Whiteboard
  sessionId="string"
  onSave={(canvasData) => {}}
/>
```

## 🎨 Styling

- **Tailwind CSS**: Utility-first CSS framework
- **Color Scheme**: Dark theme (gray-900, gray-800, etc.)
- **Responsive**: Mobile-first approach

## 🔐 Authentication

Currently supports Bearer token authentication. Add token to `localStorage`:

```javascript
localStorage.setItem('auth_token', 'your-jwt-token')
```

The API service automatically includes this in requests.

## 🐛 Debugging

### Enable Debug Logging

```javascript
// In browser console
localStorage.setItem('DEBUG', 'true')
```

### Common Issues

| Issue | Solution |
|-------|----------|
| CORS errors | Configure backend CORS for frontend URL |
| Code execution timeout | Increase backend timeout setting |
| Editor not loading | Check Monaco editor dependency |
| Whiteboard not saving | Verify session ID is correct |

## 📊 Supported Languages

| Language | ID | Icon | Piston Support |
|----------|-----|------|-----------------|
| Python 3 | PYTHON | 🐍 | ✓ |
| JavaScript | JAVASCRIPT | 📜 | ✓ |
| TypeScript | TYPESCRIPT | 📘 | ✓ (as JS) |
| Java | JAVA | ☕ | ✓ |
| Go | GO | 🐹 | ✓ |
| C++ | CPP | ⚙️ | ✓ |
| C | C | ©️ | ✓ |
| Rust | RUST | 🦀 | ✓ |
| Kotlin | KOTLIN | 🎯 | ✓ |
| Swift | SWIFT | 🍎 | ✓ |

## 🧠 State Management

Using Zustand for lightweight state management:

- **EditorStore**: Code, language, theme, font size
- **SubmissionStore**: Submission status, errors
- **TestExecutionStore**: Test results, running state
- **SessionStore**: Current session context

## 🔄 Data Flow

```
User Types Code
     ↓
Code stored in EditorStore
     ↓
User clicks "Run Code"
     ↓
Code sent to backend via API
     ↓
Backend executes with Piston
     ↓
Results returned to frontend
     ↓
Results displayed in ResultsPanel & TestCaseViewer
     ↓
Submission added to history
```

## 🚀 Performance

- **Code Splitting**: Components lazy-loaded with Suspense
- **Memoization**: useCallback for expensive operations
- **Polling**: 2-second poll interval for submission updates
- **Canvas**: Efficient whiteboard drawing with requestAnimationFrame

## 📚 Dependencies

- **react**: UI framework
- **react-dom**: DOM rendering
- **axios**: HTTP client
- **zustand**: State management
- **@monaco-editor/react**: Code editor
- **tailwindcss**: Styling
- **vite**: Build tool

## 🤝 Integration with Backend

Ensure backend is running:

```bash
# In backend directory
npm run dev
```

Then start frontend:

```bash
cd frontend
npm run dev
```

Both will run in development mode with hot-reload.

## 📝 License

ISC

## 🆘 Support

For issues or feature requests, check:
1. Backend logs: `npm run dev` output
2. Browser console: F12 → Console tab
3. Network tab: Check API requests/responses
4. DOCUMENTATION_INDEX.md in root directory

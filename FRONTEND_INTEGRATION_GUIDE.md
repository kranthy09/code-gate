# Frontend Integration Guide - CodeGate Interview Platform

Complete guide to integrate and run the React frontend with the CodeGate backend (Piston-based code execution).

## 📋 Overview

| Component | Tech Stack | Port | Purpose |
|-----------|-----------|------|---------|
| Backend | Fastify, Node.js | 3000 | REST API, Code Execution |
| Frontend | React, Vite | 5173 | Interview IDE UI |
| Database | PostgreSQL | 5432 | Data persistence |
| Cache | Redis | 6379 | Job queue, caching |
| Code Executor | Piston | 2000 | Code execution engine |

## 🚀 Quick Start

### 1. Start Backend Services

```bash
# Terminal 1: Docker services (Database, Redis, Piston)
docker compose -f docker-compose.dev.yml up -d

# Verify services are running
docker compose -f docker-compose.dev.yml ps
```

### 2. Start Backend Server

```bash
# Terminal 2: Backend API server
npm run dev
# Output: Server running on http://localhost:3000
```

### 3. Start Frontend

```bash
# Terminal 3: Frontend development server
cd frontend
npm install  # First time only
npm run dev
# Output: http://localhost:5173
```

### 4. Access the Application

Open browser: `http://localhost:5173`

Access with session parameters:
```
http://localhost:5173?sessionId=test-123&stageId=stage-123&questionId=q-123
```

## 📡 API Integration

### Environment Configuration

Frontend looks for backend at `http://localhost:3000` by default.

Create `frontend/.env.local`:
```env
VITE_API_URL=http://localhost:3000
```

### Authentication

The frontend supports JWT token authentication. Set token in localStorage:

```javascript
// In browser console
localStorage.setItem('auth_token', 'your-jwt-token')
```

Backend will include this in all API requests.

### API Endpoints Used

#### Code Submission
```http
POST /sessions/:sessionId/code-submissions
Content-Type: application/json
Authorization: Bearer {token}

{
  "questionId": "uuid",
  "language": "PYTHON",
  "code": "print('Hello')"
}

Response: CodeSubmission {
  id: string
  status: "PENDING" | "RUNNING" | "ACCEPTED" | ...
  executionResult: { passed_cases: 1, total_cases: 1, ... }
  testRuns: TestCaseRun[]
}
```

#### Get Submissions
```http
GET /sessions/:sessionId/code-submissions
Authorization: Bearer {token}

Response: CodeSubmission[]
```

#### Get Test Cases
```http
GET /stages/:stageId/questions/:questionId/test-cases
Authorization: Bearer {token}

Response: TestCase[]
```

#### Whiteboard
```http
GET /sessions/:sessionId/whiteboard
PUT /sessions/:sessionId/whiteboard
Content-Type: application/json

Request Body: { canvas_data: object }
Response: WhiteboardSnapshot
```

## 🔄 Data Flow

### Code Execution Flow
```
1. User writes code in editor
   ↓ (stored in Zustand)
2. User clicks "Run Code"
   ↓
3. Frontend POST to /code-submissions
   ↓
4. Backend stores submission in Prisma
   ↓
5. Backend sends request to Piston API
   ↓
6. Piston executes code (timeout: 5s)
   ↓
7. Backend processes test cases (if any)
   ↓
8. Backend returns CodeSubmission with results
   ↓
9. Frontend polls /code-submissions every 2s
   ↓
10. Results displayed in TestCaseViewer & ResultsPanel
   ↓
11. Submission added to history
```

### Test Case Execution
```
Test Case Input → Code Execution → Actual Output
                       ↓
               Compare with Expected
                       ↓
              Pass/Fail Result
```

## 🛠️ Development Workflow

### Making Changes

**Backend Changes:**
```bash
# Edit src/services/code-editor.service.ts
# or src/routes/code-editor.ts
npm run dev  # Hot reload
```

**Frontend Changes:**
```bash
# Edit frontend/src/components/*.tsx
npm run dev  # Vite hot reload
```

### Testing Locally

#### Test Code Submission
```bash
# In browser console
const sessionId = 'test-123'
const response = await fetch('http://localhost:3000/sessions/test-123/code-submissions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    questionId: 'q-123',
    language: 'PYTHON',
    code: "print('test')"
  })
})
const result = await response.json()
console.log(result)
```

#### Test Piston Directly
```bash
curl -X POST http://localhost:2000/api/v1/execute \
  -H "Content-Type: application/json" \
  -d '{
    "language": "python3",
    "source": "print(42)",
    "stdin": ""
  }'
```

## 📊 Frontend Architecture

### Component Hierarchy
```
App
└── InterviewIDE (main container)
    ├── LanguageSelector
    ├── CodeEditor (Monaco)
    ├── Submit Button
    ├── ResultsPanel
    │   └── Test Case Results Summary
    └── Sidebar
        ├── TestCaseViewer
        ├── SubmissionHistory
        └── Whiteboard
```

### State Management (Zustand)
```
useEditorStore
├── code: string
├── language: ProgrammingLanguage
├── fontSize: number
└── theme: 'light' | 'dark'

useSubmissionStore
├── isSubmitting: boolean
├── error: string | null
└── lastSubmission: CodeSubmission | null

useTestExecutionStore
├── isRunning: boolean
├── selectedTestCaseId: string | null
└── results: Map<string, TestCaseRun>

useSessionStore
├── sessionId: string
├── stageId: string
└── questionId: string
```

### Custom Hooks
- `useCodeSubmit()`: Handle code submission
- `useFetchSubmissions()`: Fetch submission history
- `useFetchTestCases()`: Fetch test cases

## 🎯 Supported Languages

The frontend supports all languages Piston supports:

| Language | ID | Piston | Tested |
|----------|-----|--------|--------|
| Python | PYTHON | python3 | ✓ |
| JavaScript | JAVASCRIPT | javascript | ✓ |
| TypeScript | TYPESCRIPT | javascript | ✓ |
| Java | JAVA | java | ✓ |
| Go | GO | go | ✓ |
| C++ | CPP | cpp | ✓ |
| C | C | c | ✓ |
| Rust | RUST | rust | ✓ |
| Kotlin | KOTLIN | kotlin | ✓ |
| Swift | SWIFT | swift | ✓ |

## 🐛 Troubleshooting

### Frontend can't connect to backend
```
Error: Failed to fetch from http://localhost:3000
Solution:
1. Check backend is running: npm run dev in root
2. Check port 3000 is not blocked
3. Update VITE_API_URL in frontend/.env.local
```

### Code execution timeout
```
Error: Code execution timeout
Solution:
1. Check Piston is running: docker ps
2. Increase timeout in backend config
3. Verify test case input isn't too large
```

### Whiteboard not syncing
```
Error: Whiteboard updates not persisting
Solution:
1. Check sessionId is correct
2. Verify JWT token in localStorage
3. Check Redis connection in backend logs
```

### Editor not loading
```
Error: Monaco editor blank/not rendering
Solution:
1. Check browser console for errors (F12)
2. Clear browser cache: Ctrl+Shift+Del
3. npm run build && npm run preview
```

### Test cases not showing
```
Error: No test cases in dropdown
Solution:
1. Verify questionId parameter in URL
2. Create test cases via backend API
3. Check permission level (may be hidden)
```

## 📈 Performance Optimization

### Frontend
- Monaco editor lazy-loaded with Suspense
- Polling interval: 2 seconds (configurable)
- Canvas-based whiteboard for efficiency
- Zustand for minimal re-renders

### Backend
- Piston execution timeout: 5 seconds
- Test case run in parallel (future)
- Result caching in Redis
- Database query optimization

### Tips
1. **Reduce polling**: Increase interval in `useFetchSubmissions.ts`
2. **Lazy load**: Import components with `lazy()` and `Suspense`
3. **Memoize**: Use `useCallback` for handlers
4. **Debounce**: Add debouncing to editor onChange

## 🔐 Security Considerations

### Authentication
- JWT tokens stored in localStorage
- Bearer token in Authorization header
- Token validation in backend middleware

### Code Execution
- Piston runs code in isolated containers
- 5-second timeout prevents infinite loops
- Memory limits enforced by Piston
- No access to host filesystem

### API
- CORS enabled for frontend origin
- Input validation with Zod
- Rate limiting (future)
- HTTPS in production

## 📚 Additional Resources

- **Backend Docs**: See `DOCUMENTATION_INDEX.md`
- **API Spec**: Swagger at `http://localhost:3000/docs`
- **Piston Docs**: https://github.com/engineer-man/piston
- **React Docs**: https://react.dev
- **Tailwind Docs**: https://tailwindcss.com

## 🚀 Deployment

### Frontend Build
```bash
cd frontend
npm run build
# Output in frontend/dist/

# Test production build locally
npm run preview
# Visit http://localhost:4173
```

### Docker Deployment
Create `Dockerfile.frontend`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ .
RUN npm run build
EXPOSE 5173
CMD ["npm", "run", "preview"]
```

### Environment Variables (Production)
```env
VITE_API_URL=https://api.yourdomain.com
VITE_ENABLE_WHITEBOARD=true
VITE_ENABLE_HISTORY=true
```

## 🎓 Learning Path

1. **Understand Architecture**: Read `PROJECT_STRUCTURE.md`
2. **Run Locally**: Follow "Quick Start" section
3. **Explore Components**: Check `frontend/src/components/`
4. **Modify UI**: Change colors in `tailwind.config.js`
5. **Add Features**: Add hooks in `frontend/src/hooks/`
6. **Deploy**: Use Docker or your preferred platform

## 🆘 Getting Help

1. Check browser console (F12 → Console)
2. Check backend logs: `npm run dev` output
3. Test API directly: Use curl or Postman
4. Review DOCUMENTATION_INDEX.md
5. Check GitHub issues

---

**Last Updated**: March 27, 2024
**Frontend Version**: 1.0.0
**Backend Compatibility**: Piston-integrated (v3+)

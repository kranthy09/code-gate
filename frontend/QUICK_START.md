# Frontend Quick Start Guide

Get the CodeGate frontend running in 5 minutes.

## ⚡ 30-Second Setup

```bash
# 1. Install dependencies
cd frontend
npm install

# 2. Create environment file
cp .env.example .env.local

# 3. Start development server
npm run dev

# Open: http://localhost:5173
```

## 🎮 Using the IDE

### Basic Flow
1. **Select Language**: Choose from dropdown (Python, JavaScript, etc.)
2. **Write Code**: Type in the Monaco editor
3. **Add Test Cases**: View in right sidebar
4. **Run Code**: Click "Run Code" button
5. **View Results**: See pass/fail in test viewer
6. **Check History**: View past submissions in sidebar

### Example Code

**Python:**
```python
def add(a, b):
    return a + b

print(add(2, 3))  # Output: 5
```

**JavaScript:**
```javascript
function add(a, b) {
  return a + b;
}

console.log(add(2, 3));  // Output: 5
```

## 📝 Test Cases

Test cases appear in the right sidebar. Each shows:
- **Status**: ✓ Pass, ✗ Fail, ○ Not run
- **Input**: Test input
- **Expected**: Expected output
- **Actual**: Your code's output (after running)

### Running Tests
1. Click "Run All" button (top of test cases)
2. Wait for execution (usually < 1 second)
3. View results highlighted in green/red

## 🔗 Integration with Backend

Frontend needs backend running on `http://localhost:3000`:

```bash
# Terminal 1: Start Docker services
docker compose -f docker-compose.dev.yml up -d

# Terminal 2: Start backend server
npm run dev

# Terminal 3: Start frontend
cd frontend && npm run dev
```

## 🎨 Customization

### Change Theme
In `src/components/CodeEditor.tsx`:
```typescript
theme={theme === 'dark' ? 'vs-dark' : 'vs'}
// Change to: 'vs' for light theme
```

### Adjust Font Size
In editor toolbar: Use range slider (10-24px)

### Modify Colors
Edit `tailwind.config.js`:
```javascript
colors: {
  gray: {
    900: '#111827',  // Change these
    800: '#1f2937',
  }
}
```

## 🐛 Common Issues

### Port 5173 Already in Use
```bash
# Kill process on port 5173
lsof -i :5173
kill -9 <PID>
```

### API Connection Error
```bash
# Check backend is running
curl http://localhost:3000/health

# Update API URL if needed
# Edit frontend/.env.local
VITE_API_URL=http://your-backend-url:3000
```

### Editor Blank
- Clear browser cache: Ctrl+Shift+Delete
- Hard refresh: Ctrl+F5 or Cmd+Shift+R
- Check console: F12 → Console tab

### Test Cases Not Loading
- Verify questionId in URL
- Check backend has test cases created
- Verify JWT token if auth required

## 📱 URL Parameters

Pass session info via URL:
```
http://localhost:5173?sessionId=abc&stageId=xyz&questionId=123
```

## 🚀 Build for Production

```bash
npm run build       # Create optimized build
npm run preview     # Test production build locally
```

Output: `frontend/dist/` - Ready for deployment

## 📚 Component Guide

| Component | File | Purpose |
|-----------|------|---------|
| InterviewIDE | components/InterviewIDE.tsx | Main container |
| CodeEditor | components/CodeEditor.tsx | Monaco editor |
| LanguageSelector | components/LanguageSelector.tsx | Language chooser |
| TestCaseViewer | components/TestCaseViewer.tsx | Test interface |
| ResultsPanel | components/ResultsPanel.tsx | Results display |
| SubmissionHistory | components/SubmissionHistory.tsx | Past submissions |
| Whiteboard | components/Whiteboard.tsx | Drawing canvas |

## 🔐 Authentication

Add JWT token (if required):
```javascript
// In browser console
localStorage.setItem('auth_token', 'your-token')
// Now reload the page
```

Token will be sent in all API requests automatically.

## 💡 Tips & Tricks

### Copy Code
Click "Copy" button in editor toolbar

### Clear Editor
Click "Clear" button next to submit button

### Draw on Whiteboard
- Select color and brush size
- Click and drag to draw
- Click "Save" to persist

### View Past Submissions
Click "History" tab in right sidebar

### Fast Keyboard Shortcuts
- Ctrl+Enter: Submit code
- Ctrl+D: Select word
- Ctrl+/: Toggle comment

## 🔗 Useful Links

- **Backend API**: http://localhost:3000
- **Swagger Docs**: http://localhost:3000/docs
- **Database GUI**: http://localhost:8080
- **Redis GUI**: http://localhost:8081

## 📞 Support

**Having issues?**
1. Check browser console (F12)
2. Read full guide: `README.md`
3. Check integration guide: `../FRONTEND_INTEGRATION_GUIDE.md`
4. Review backend docs: `../DOCUMENTATION_INDEX.md`

---

**Happy Coding! 🚀**

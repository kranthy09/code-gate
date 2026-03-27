#!/bin/bash

# CodeGate API Test Script
# Usage: bash test-api.sh
# Or: chmod +x test-api.sh && ./test-api.sh

set -e

BASE_URL="http://localhost:3000/v1"
HEALTH_URL="http://localhost:3000/health"

echo "=========================================="
echo "CodeGate API E2E Test"
echo "=========================================="
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Helper function to print colored output
print_step() {
  echo -e "${BLUE}[STEP]${NC} $1"
}

print_success() {
  echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
  echo -e "${RED}[ERROR]${NC} $1"
}

# Check if server is running
print_step "Checking if CodeGate is running..."
if ! curl -s $HEALTH_URL > /dev/null 2>&1; then
  print_error "CodeGate is not running on http://localhost:3000"
  echo ""
  echo "Start it with:"
  echo "  docker compose -f docker-compose.dev.yml up -d"
  echo "  npm run dev"
  echo ""
  exit 1
fi
print_success "CodeGate is running ✓"
echo ""

# 1. Login
print_step "1. Logging in as admin..."
LOGIN_RESPONSE=$(curl -s -X POST $BASE_URL/auth/login \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "admin@codegate.io",
    "password": "Admin@1234"
  }')

TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.token // empty')
if [ -z "$TOKEN" ]; then
  print_error "Failed to login"
  echo "Response: $LOGIN_RESPONSE"
  exit 1
fi
print_success "Logged in with token: ${TOKEN:0:20}..."
echo ""

AUTH_HEADER="Authorization: Bearer $TOKEN"

# 2. Create Skill
print_step "2. Creating skill..."
SKILL=$(curl -s -X POST $BASE_URL/skills \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Go Programming",
    "domain": "ALGORITHMS"
  }')
SKILL_ID=$(echo $SKILL | jq -r '.id // empty')
if [ -z "$SKILL_ID" ]; then
  print_error "Failed to create skill"
  exit 1
fi
print_success "Skill created: $SKILL_ID"
echo ""

# 3. Create Template
print_step "3. Creating interview template..."
TEMPLATE=$(curl -s -X POST $BASE_URL/templates \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Backend Engineer Interview v1",
    "description": "Complete backend interview process"
  }')
TEMPLATE_ID=$(echo $TEMPLATE | jq -r '.id // empty')
if [ -z "$TEMPLATE_ID" ]; then
  print_error "Failed to create template"
  exit 1
fi
print_success "Template created: $TEMPLATE_ID"
echo ""

# 4. Add Stage to Template
print_step "4. Adding DSA stage to template..."
STAGE=$(curl -s -X POST $BASE_URL/templates/$TEMPLATE_ID/stages \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "DSA Round",
    "type": "DSA",
    "durationMins": 60,
    "minEvaluators": 1,
    "passScoreThreshold": 2.5,
    "stageTool": "CODE_EDITOR"
  }')
STAGE_ID=$(echo $STAGE | jq -r '.id // empty')
if [ -z "$STAGE_ID" ]; then
  print_error "Failed to create stage"
  exit 1
fi
print_success "Stage created: $STAGE_ID"
echo ""

# 5. Create Role
print_step "5. Creating role..."
ROLE=$(curl -s -X POST $BASE_URL/roles \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d "{
    \"title\": \"Senior Backend Engineer\",
    \"department\": \"Engineering\",
    \"level\": \"SENIOR\",
    \"templateId\": \"$TEMPLATE_ID\"
  }")
ROLE_ID=$(echo $ROLE | jq -r '.id // empty')
if [ -z "$ROLE_ID" ]; then
  print_error "Failed to create role"
  exit 1
fi
print_success "Role created: $ROLE_ID"
echo ""

# 6. Create Candidate
print_step "6. Registering candidate..."
CANDIDATE=$(curl -s -X POST $BASE_URL/candidates \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d '{
    "fullName": "Jane Doe",
    "email": "jane.doe@example.com",
    "resumeUrl": "https://example.com/resume.pdf"
  }')
CANDIDATE_ID=$(echo $CANDIDATE | jq -r '.id // empty')
if [ -z "$CANDIDATE_ID" ]; then
  print_error "Failed to create candidate"
  exit 1
fi
print_success "Candidate created: $CANDIDATE_ID"
echo ""

# 7. Create Application
print_step "7. Creating application..."
APPLICATION=$(curl -s -X POST $BASE_URL/applications \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d "{
    \"candidateId\": \"$CANDIDATE_ID\",
    \"roleId\": \"$ROLE_ID\"
  }")
APP_ID=$(echo $APPLICATION | jq -r '.id // empty')
if [ -z "$APP_ID" ]; then
  print_error "Failed to create application"
  exit 1
fi
print_success "Application created: $APP_ID"
echo ""

# 8. Get Application Details
print_step "8. Fetching application details..."
APP_DETAILS=$(curl -s $BASE_URL/applications/$APP_ID \
  -H "$AUTH_HEADER")
APP_STATUS=$(echo $APP_DETAILS | jq -r '.status // empty')
if [ -z "$APP_STATUS" ]; then
  print_error "Failed to fetch application"
  exit 1
fi
print_success "Application status: $APP_STATUS"
echo ""

# 9. Create Interviewer
print_step "9. Creating interviewer..."
INTERVIEWER=$(curl -s -X POST $BASE_URL/interviewers \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "John Smith",
    "email": "john@codegate.io",
    "role": "HIRING_MANAGER"
  }')
INTERVIEWER_ID=$(echo $INTERVIEWER | jq -r '.id // empty')
if [ -z "$INTERVIEWER_ID" ]; then
  print_error "Failed to create interviewer"
  exit 1
fi
print_success "Interviewer created: $INTERVIEWER_ID"
echo ""

# 10. Create Interview Session
print_step "10. Scheduling interview session..."
SCHEDULED_AT=$(date -u -d '+1 hour' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v+1H +%Y-%m-%dT%H:%M:%SZ)
SESSION=$(curl -s -X POST $BASE_URL/applications/$APP_ID/sessions \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d "{
    \"scheduledAt\": \"$SCHEDULED_AT\",
    \"meetingUrl\": \"https://meet.google.com/abc-def-ghi\",
    \"panel\": [
      {
        \"interviewerId\": \"$INTERVIEWER_ID\",
        \"role\": \"LEAD\"
      }
    ]
  }")
SESSION_ID=$(echo $SESSION | jq -r '.id // empty')
if [ -z "$SESSION_ID" ]; then
  print_error "Failed to create session"
  echo "Response: $SESSION"
  exit 1
fi
print_success "Session created: $SESSION_ID"
echo ""

# 11. Start Session
print_step "11. Starting session..."
START_RESPONSE=$(curl -s -X POST $BASE_URL/sessions/$SESSION_ID/start \
  -H "$AUTH_HEADER")
SESSION_STATUS=$(echo $START_RESPONSE | jq -r '.status // empty')
if [ "$SESSION_STATUS" != "IN_PROGRESS" ]; then
  print_error "Failed to start session"
  exit 1
fi
print_success "Session started: $SESSION_STATUS"
echo ""

# 12. Submit Evaluation
print_step "12. Submitting evaluation..."
EVALUATION=$(curl -s -X POST $BASE_URL/sessions/$SESSION_ID/evaluations \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d "{
    \"interviewerId\": \"$INTERVIEWER_ID\",
    \"score\": 4,
    \"notes\": \"Strong technical skills\",
    \"signalsObserved\": [\"problem_solving\", \"coding\"]
  }")
EVAL_ID=$(echo $EVALUATION | jq -r '.id // empty')
if [ -z "$EVAL_ID" ]; then
  print_error "Failed to create evaluation"
  exit 1
fi
print_success "Evaluation submitted: $EVAL_ID"
echo ""

# 13. Submit Decision
print_step "13. Submitting decision..."
DECISION=$(curl -s -X POST $BASE_URL/sessions/$SESSION_ID/decisions \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d "{
    \"interviewerId\": \"$INTERVIEWER_ID\",
    \"verdict\": \"YES\",
    \"notes\": \"Recommend to move forward\"
  }")
DECISION_ID=$(echo $DECISION | jq -r '.id // empty')
if [ -z "$DECISION_ID" ]; then
  print_error "Failed to create decision"
  exit 1
fi
print_success "Decision submitted: $DECISION_ID"
echo ""

# 14. Complete Session
print_step "14. Completing session..."
COMPLETE_RESPONSE=$(curl -s -X POST $BASE_URL/sessions/$SESSION_ID/complete \
  -H "$AUTH_HEADER" \
  -H 'Content-Type: application/json' \
  -d '{}')
SESSION_FINAL_STATUS=$(echo $COMPLETE_RESPONSE | jq -r '.status // empty')
if [ "$SESSION_FINAL_STATUS" != "COMPLETED" ]; then
  print_error "Failed to complete session"
  exit 1
fi
print_success "Session completed: $SESSION_FINAL_STATUS"
echo ""

# 15. Advance Application
print_step "15. Advancing application..."
ADVANCE_RESPONSE=$(curl -s -X POST $BASE_URL/applications/$APP_ID/advance \
  -H "$AUTH_HEADER")
NEW_STATUS=$(echo $ADVANCE_RESPONSE | jq -r '.status // empty')
if [ -z "$NEW_STATUS" ]; then
  print_error "Failed to advance application"
  exit 1
fi
print_success "Application advanced to: $NEW_STATUS"
echo ""

# 16. Compute Scorecard
print_step "16. Computing scorecard..."
SCORECARD=$(curl -s $BASE_URL/applications/$APP_ID/scorecard \
  -H "$AUTH_HEADER")
OVERALL_SCORE=$(echo $SCORECARD | jq -r '.overallScore // empty')
RECOMMENDATION=$(echo $SCORECARD | jq -r '.recommendation // empty')
if [ -z "$OVERALL_SCORE" ]; then
  print_error "Failed to compute scorecard"
  exit 1
fi
print_success "Scorecard computed"
echo "  Overall Score: $OVERALL_SCORE"
echo "  Recommendation: $RECOMMENDATION"
echo ""

# 17. Check Communications Log
print_step "17. Checking communications log..."
COMMUNICATIONS=$(curl -s "$BASE_URL/communications?applicationId=$APP_ID" \
  -H "$AUTH_HEADER")
COMM_COUNT=$(echo $COMMUNICATIONS | jq 'length')
print_success "Found $COMM_COUNT communication(s)"
echo ""

# 18. Get Application Audit Trail
print_step "18. Fetching audit trail..."
AUDIT=$(curl -s $BASE_URL/applications/$APP_ID/audit \
  -H "$AUTH_HEADER")
AUDIT_COUNT=$(echo $AUDIT | jq 'length')
print_success "Audit trail has $AUDIT_COUNT entries"
echo ""

# Summary
echo "=========================================="
echo -e "${GREEN}✓ ALL TESTS PASSED!${NC}"
echo "=========================================="
echo ""
echo "Summary:"
echo "  Template ID:    $TEMPLATE_ID"
echo "  Stage ID:       $STAGE_ID"
echo "  Role ID:        $ROLE_ID"
echo "  Candidate ID:   $CANDIDATE_ID"
echo "  Interviewer ID: $INTERVIEWER_ID"
echo "  Application ID: $APP_ID"
echo "  Session ID:     $SESSION_ID"
echo ""
echo "Next steps:"
echo "  • View API docs: http://localhost:3000/docs"
echo "  • View database: http://localhost:8080 (Adminer)"
echo "  • Monitor Redis: http://localhost:8081"
echo "  • Check logs:    docker compose logs -f"
echo ""

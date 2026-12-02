# Codex Execution Plan

## Rule of execution
Run one prompt at a time. Do not batch prompts.

## Sequence
1. foundation and layout shell
2. supabase clients and auth
3. i18n and locale routing
4. SQL migrations baseline
5. RLS functions and policies
6. tenant onboarding and context
7. branches
8. catalog
9. customers and pricing
10. invoice draft editor
11. invoice issue workflow
12. inventory posting
13. payments
14. reminders
15. templates, storage, PDF, email
16. reports

## Review gates after each step
- compiles
- route renders
- validation works
- tenant isolation preserved
- locale labels load
- no TODO placeholders in critical paths

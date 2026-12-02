# Screen Spec — Login

## Purpose
Authenticate an existing user and redirect them into the tenant-aware dashboard.

## Layout
Centered auth card on neutral background.

## Fields
- email
- password

## Actions
- Sign in
- Forgot password link
- Go to register

## Validation
- email required and valid
- password required

## Behavior
- on success redirect to locale-scoped dashboard or onboarding if no tenant membership exists
- show inline auth error above submit

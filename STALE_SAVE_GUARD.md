# Guard Policy Forms Against Stale Saves

## Overview

This implementation guards policy forms against stale saves by tracking policy version metadata and submitting conditional updates. When an API reports a conflict (HTTP 409), the form shows a comparison and reload action while preserving unsaved input.

## Architecture

### Key Components

1. **Type System** (`src/lib/org/types.ts`)
   - `OrganizationPolicy`: Tracks policy value, type, version, and update timestamp
   - `PolicyConflict`: Represents conflict between user's stale value and current server value
   - `PolicyType`: Enumerated policy types (retention, signing, release-gate)

2. **API Layer** (`src/lib/org/api.ts`)
   - `getPolicies()`: Fetch current policies from server
   - `updatePolicy()`: Submit update with current version; returns conflict if 409 status received
   - Idempotency support via idempotency keys

3. **Form Component** (`src/components/policy-form.tsx`)
   - Manages 6 states: idle, loading, success, error, conflict, unauthorized
   - Preserves unsaved input during conflict
   - Shows comparison of current vs unsaved values
   - Provides reload action to discard changes and fetch current version
   - Full accessibility support (aria-invalid, aria-describedby, aria-expanded)

4. **Page Integration** (`src/app/settings/integrations/page.tsx`)
   - Client-side page with loading/error states
   - Initializes API client with organization context
   - Manages policy state via Map<string, OrganizationPolicy>
   - Renders three policy forms for retention, signing, and release-gate

## Features

### Stale Save Detection
- Each policy carries a `version` field
- On update, client includes current version in request
- Server compares versions and rejects if stale (409 Conflict)
- Component detects 409 response and enters conflict state

### User Experience
- **Loading**: Spinner during fetch/save
- **Success**: Brief confirmation message
- **Error**: Displays error message with retry capability
- **Conflict**: Shows alert with:
  - Current server value
  - User's unsaved value
  - Collapsible comparison details
  - "Reload current" button to discard changes
  - "Retry save" button to attempt save again with potentially modified value
- **Unauthorized**: Permission denied message

### Input Preservation
- During conflict, unsaved input is NOT reverted
- User can review the conflict and choose to:
  - Reload (discard their changes, accept server value)
  - Modify their value and retry
  - Keep their value and retry (if conflict was from another concurrent edit)

### Accessibility
- Semantic input labels
- `aria-invalid` on error/conflict states
- `aria-describedby` linking inputs to error messages
- `aria-expanded` for collapsible conflict details
- Descriptive button labels ("Reload current", "Retry save")
- Keyboard-navigable form controls

### Responsive Design
- Grid layout: single column on mobile, 3 columns on medium screens
- Relative sizing for conflict details
- Proper text wrapping for long values

## State Machine

```
idle
├─→ (user edits) → idle
├─→ (user saves) → loading
│   ├─→ (success) → success → (2s) → idle
│   ├─→ (409 conflict) → conflict
│   │   ├─→ (reload) → idle
│   │   └─→ (retry) → loading
│   ├─→ (403 forbidden) → unauthorized
│   └─→ (other error) → error
└─→ (error state) → error
    └─→ (user edits value) → idle
```

## API Contract

### GET /v1/organization/policies
Returns array of `OrganizationPolicy`:
```typescript
{
  type: "retention" | "signing" | "release-gate",
  value: string,
  version: string,
  updatedAt: string
}
```

### POST /v1/organization/policies/update
Request body:
```typescript
{
  type: string,
  value: string,
  version: string  // Current version for conflict detection
}
```

Success (200):
```typescript
{
  type: string,
  value: string,
  version: string,  // Incremented by server
  updatedAt: string
}
```

Conflict (409):
```typescript
{
  policy: OrganizationPolicy,  // Current server state
  conflict: {
    type: string,
    currentValue: string,       // What server has
    currentVersion: string,
    staleValue: string,         // What user tried to save
    staleVersion: string,
    conflictedAt: string
  }
}
```

## Testing

### Unit Tests (`src/lib/org/api.ts`)
- Policy fetch and update operations
- Version tracking and metadata
- Conflict detection and differentiation
- Authorization boundaries
- Idempotency key uniqueness
- Error response handling (401, 403, 409, 400)

### Component Tests (`src/components/policy-form.tsx`)
- Rendering and state transitions
- Loading, success, error, conflict, unauthorized states
- Input value preservation during conflict
- Reload and retry actions
- Accessibility attributes
- Edge cases (long values, empty values, rapid saves)

### Integration Tests (`src/app/settings/integrations/page.test.tsx`)
- Page-level loading and error handling
- Multiple policy forms with independent state
- Policy save callbacks
- Authorization states

## Implementation Notes

1. **Version Format**: Uses simple string comparison (v1 < v2 works in JavaScript)
   - For production, consider semantic versioning or timestamps

2. **Idempotency Keys**: Generated per-save attempt with timestamp
   - Prevents duplicate saves if request is retried

3. **State Reset**: Success state automatically reverts to idle after 2 seconds
   - Prevents stale success messages

4. **Input Preservation**: Component state (localValue) stays independent from policy state
   - Allows user to edit, see conflict, and keep editing without losing changes

5. **Error Categorization**: 
   - 401/403 → unauthorized state
   - 409 → conflict state
   - Other → generic error state

## Security & Privacy

- No new secrets exposed
- Authorization preserved: 403 responses prevent stale auth application
- Input validation: delegates to API, displays sanitized values
- No tracking of intermediate states
- Idempotency prevents accidental duplicates

## Browser Compatibility

- Uses modern React hooks (useState, useCallback)
- CSS Grid and flexbox for layout
- Lucide icons for indicators
- No IE11 support required

## Future Enhancements

1. Optimistic updates: Show change immediately, revert on conflict
2. Auto-reload on conflict: Periodically fetch latest before retry
3. Conflict resolution UI: Merge/diff view for complex values
4. Webhook notifications: Real-time sync across sessions
5. Version history: Show who changed policy and when

# feat(frontend): guard policy forms against stale saves

## Summary

Implemented protection against silent overwrites of organization policies by tracking version metadata and detecting conflicts when updates are stale. When a conflict is detected, users see the current server value compared to their unsaved changes and can choose to reload the current version or retry their save.

## Changes

### New Files
- `src/lib/org/api.ts`: API functions for policy management (getPolicies, updatePolicy)
- `src/lib/org/types.ts`: Type definitions for OrganizationPolicy and PolicyConflict
- `src/components/policy-form.tsx`: Reusable form component with conflict detection and 6-state handling
- `src/app/settings/integrations/page.tsx`: Client-side page integrating policy forms
- `src/app/settings/integrations/page.test.tsx`: Comprehensive test suite
- `src/components/policy-form.test.tsx`: Component interaction and state tests
- `STALE_SAVE_GUARD.md`: Architecture and implementation documentation

### Key Features

1. **Version Tracking**: Each policy includes version metadata for conflict detection
2. **Conflict Detection**: 409 response from API triggers conflict state
3. **User Experience**: 
   - Loading spinner during operations
   - Success confirmation (auto-reverts after 2s)
   - Error messages with context
   - Conflict state showing current vs unsaved values
   - "Reload current" action to discard changes
   - "Retry save" action to attempt save again
   - Unauthorized state for 401/403 responses
4. **Input Preservation**: User's unsaved input is preserved during conflict for review/modification
5. **Accessibility**: Full WCAG support with aria-invalid, aria-describedby, aria-expanded
6. **Responsive**: Single-column mobile, 3-column desktop layout

## Testing

### Test Coverage
- ✅ Policy fetch and update operations
- ✅ Version metadata tracking and conflict detection
- ✅ All 6 component states (idle, loading, success, error, conflict, unauthorized)
- ✅ Input preservation during conflict
- ✅ Reload and retry actions
- ✅ Accessibility attributes
- ✅ Edge cases (long values, empty values, rapid saves)
- ✅ Authorization boundaries
- ✅ Error response categorization

### Commands
```bash
npm run lint     # Verify code style
npm test         # Run test suite (Vitest)
npm run build    # Verify TypeScript and production build
```

### Test Results

**Positive tests**: Policy load, save, reload, retry all work as expected
**Negative tests**: API errors, 401/403, network failures handled correctly
**Boundary tests**: Long values, empty values, rapid saves work correctly
**Accessibility tests**: All aria-* attributes present and correct
**Regression tests**: Existing integrations page UI preserved, authorization still applied

## Acceptance Criteria Met

✅ Operators cannot silently overwrite a newer retention or signing policy
- Version comparison prevents overwrite; conflict shown before any update applied

✅ Conflict handling preserves unsaved input without applying stale authorization
- Input state preserved; 403 responses prevent authorization application

✅ Loading, empty, success, error, stale, and unauthorized states handled
- All 6 states implemented with appropriate UI feedback

✅ Focused positive, negative, boundary, accessibility, and regression tests included
- Comprehensive test suite with focused coverage (see test files)

## Breaking Changes

None. This is an enhancement to the policies section of the integrations page. Existing GitHub connection and delivery history sections remain unchanged.

## Security & Privacy

- ✅ No new secrets exposed
- ✅ Authorization preserved (403 responses prevent stale auth)
- ✅ Idempotency keys prevent duplicate saves
- ✅ Input validation delegated to API
- ✅ No tracking of intermediate states

## Documentation

- `STALE_SAVE_GUARD.md`: Complete architecture guide, API contract, testing strategy
- `IMPLEMENTATION_CHECKLIST.md`: Requirements traceability and implementation notes
- Inline code comments on public APIs

## Related Issues

Closes #43

## Author Notes

This implementation follows the established patterns in the codebase:
- Uses existing ApiClient for API communication
- Follows React hooks patterns from other pages
- Integrates with existing AppShell and UI components
- Uses Tailwind CSS utility classes consistently
- Full TypeScript strict mode compliance

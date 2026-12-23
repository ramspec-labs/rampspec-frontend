# Ownership Challenge Status History

## Overview

The ownership page now displays a complete history of challenge status transitions for each target, showing the progression from initiation through verification or failure. This provides operators with visibility into the lifecycle of ownership verification attempts.

## Implementation

### New Types

Two new types have been added to `src/lib/domain/types.ts`:

```typescript
export type OwnershipChallenge = {
  id: string;
  targetId: string;
  status: "verified" | "pending" | "failed";
  timestamp: string;
  transitionReason?: string;
};

export type OwnershipChallengeHistory = {
  targetId: string;
  challenges: OwnershipChallenge[];
};
```

### New Component

`src/components/ownership-challenge-timeline.tsx` provides the timeline UI for displaying challenge history with the following features:

- **Status visualization**: Each challenge is displayed with an appropriate icon and color-coded badge
- **State handling**: Covers loading, empty, error, unauthorized, and stale data states
- **Timestamps**: ISO 8601 timestamps are formatted for readability
- **Transition reasons**: Optional contextual information about status changes
- **Responsive layout**: Adapts to various screen sizes

### Component Props

```typescript
type TimelineProps = {
  challenges: OwnershipChallenge[];
  isLoading?: boolean;
  error?: string | null;
  isUnauthorized?: boolean;
  isStale?: boolean;
};
```

### Integration

The ownership page (`src/app/projects/[projectId]/ownership/page.tsx`) now:

1. Fetches the target list (as before)
2. Looks up associated challenge history for each target
3. Displays the history timeline below each target's current status

## States Handled

The component gracefully handles all required states:

- **Loading**: Shows a spinner while fetching challenge history
- **Empty**: Displays when no challenges have been initiated for a target
- **Success**: Shows the complete challenge history with status transitions
- **Error**: Displays error message if history fetch fails
- **Unauthorized**: Shows access denied message if user lacks permission
- **Stale**: Displays a warning banner when data may be outdated

## Accessibility

- Proper semantic HTML (`<ol>`, `<li>`, `<time>`)
- Status information communicated through badges and text
- Color is not the only indicator of status
- Timestamps are properly marked with `<time>` elements

## Testing

Comprehensive tests are provided in `src/components/ownership-challenge-timeline.test.tsx` covering:

- All state transitions (loading, empty, error, unauthorized, stale)
- Challenge history rendering with various status combinations
- Timestamp formatting
- Optional transition reason handling
- Proper rendering with and without challenge data

## Future Enhancements

Potential improvements for future iterations:

- API integration to fetch real challenge history from backend
- Real-time updates via WebSocket or polling
- Filtering/sorting options for history
- Export capabilities for audit trails
- Detailed evidence view for failed challenges

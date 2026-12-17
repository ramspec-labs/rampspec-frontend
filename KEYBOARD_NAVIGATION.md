# Keyboard Navigation for Runner Inventory

## Overview

This document describes the keyboard navigation features added to the runner inventory table component. These features enable operators to inspect and act on runners without pointer input.

## Features

### Row Navigation
- **Arrow Up/Down**: Navigate between table rows using arrow keys
  - `ArrowUp`: Move focus to the previous row
  - `ArrowDown`: Move focus to the next row
  - Focus does not wrap around at table boundaries
  - Only available on rows, not on the header

### Row Actions
- **Enter/Space**: Trigger row action on the focused row
  - `Enter`: Activate the row action
  - `Space`: Activate the row action
  - If `onRowAction` callback is provided, it is called with the row data

### Sort Navigation
- **Sort Headers**: Click or press Enter on column headers to sort
  - Sortable columns are indicated with visual styling
  - Sort cycling: ascending → descending → none
  - Switching to a different column resets sort to ascending
  - All sort headers have ARIA attributes and descriptive titles

## Implementation Details

### DataTable Component (`src/components/ui/data-table.tsx`)

#### New Props
- `onRowAction?: (row: T, event: KeyboardEvent) => void` - Optional callback when a row is activated via keyboard

#### Keyboard Event Handling
The table rows now handle the following keyboard events:
- `ArrowUp` / `ArrowDown` - Navigate between rows with automatic focus management
- `Enter` / `Space` - Trigger row actions

#### Accessibility Attributes
- `role="grid"` on the table element for proper semantic structure
- `role="row"` on each row for grid navigation
- `role="columnheader"` on header cells
- `role="cell"` on data cells
- `aria-rowindex` on each row for position information
- `tabindex` management for keyboard focus
- Visual focus indicators via focus ring styling

#### Focus Management
- Rows use `tabIndex` to control keyboard focus flow
- Only the focused row has `tabIndex="0"`, others have `tabIndex="-1"`
- Focus styling includes a 2px ring with the accent color
- Automatic focus advancement when navigating with arrow keys

### Runner Page (`src/app\settings\runners\page.tsx`)

#### Updated Implementation
- Converted from minified HTML to a component-based approach
- Added TypeScript types for the Runner data structure
- Implemented `onRowAction` handler to display selected runner information
- Defined column configuration with sortable columns:
  - Runner name (sortable)
  - Mode (sortable)
  - Version (sortable)
  - Heartbeat (not sortable)
  - Health status (sortable)
  - Lease status (sortable)

#### Visual Feedback
- Selected runner information displays below the table
- Each row highlights on hover
- Focused rows show a visual ring indicator
- Status badges display health status with color coding

## Usage Example

```tsx
<DataTable
  caption="Registered runners"
  columns={columns}
  rows={runners}
  onRowAction={(runner) => {
    setSelectedRunner(runner);
  }}
/>
```

## Accessibility Features

### WCAG Compliance
- Keyboard navigation follows ARIA Authoring Practices for data tables
- Table structure uses proper semantic HTML with grid roles
- Focus indicators meet WCAG AA contrast requirements
- All interactive elements have descriptive labels and titles

### Screen Reader Support
- Table caption provides context via SR-only text
- Column headers are properly scoped
- Row numbers are indicated via `aria-rowindex`
- Sort state is communicated via `aria-sort` attributes
- Button titles provide context for sort behavior

## Browser Support

This feature uses standard keyboard events and ARIA attributes supported across all modern browsers:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## Testing

### Unit Tests
Test coverage includes:
- Keyboard navigation (ArrowUp/Down)
- Row action triggering (Enter/Space)
- Focus management and tabIndex behavior
- Empty state handling
- Accessibility attributes
- Sort state cycling

See `src/components/ui/data-table.test.tsx` for detailed tests.

### Manual Testing
1. Tab to the table - first row should be reachable
2. Use ArrowUp/Down to navigate rows
3. Press Enter or Space on a row to trigger the action
4. Verify visual focus indicators are visible
5. Verify sort headers work with keyboard

## Future Enhancements

Potential improvements for future iterations:
- Home/End keys to jump to first/last row
- Page Up/Down for scrollable tables
- Multi-select with Shift+ArrowUp/Down
- Context menu on right-click or Shift+F10
- Cell-level navigation with ArrowLeft/Right

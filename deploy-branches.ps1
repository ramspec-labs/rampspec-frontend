# Script to create branches and commit changes for all 4 issues

$ErrorActionPreference = 'Continue'

Write-Host "Starting deployment of 4 feature branches..." -ForegroundColor Green

# Issue 63: Preserve report filters
Write-Host "`n=== Issue #63: Preserve report filters ===" -ForegroundColor Cyan
git checkout -b feat/preserve-report-filters-across-finding-navigation
git add src/app/reports/\[reportId\]/findings/\[findingId\]/page.tsx
git add src/components/report-findings-view.tsx
git add src/lib/reports/filters.test.ts
git commit -m "feat(reports): preserve filters across finding navigation

Implement filter preservation across report-to-finding navigation:
- Add filters to finding page URL for round-trip preservation
- Build finding links with query parameters containing filters
- Add comprehensive tests for filter validation, injection, and stale data handling
- Implement focus restoration when returning to report

Fixes #63"
Write-Host "Branch feat/preserve-report-filters-across-finding-navigation committed" -ForegroundColor Green

# Issue 50: Format dates with locale
Write-Host "`n=== Issue #50: Format dates with locale ===" -ForegroundColor Cyan
git checkout develop
git checkout -b feat/format-dates-with-reviewer-locale-settings
git add src/lib/i18n/format.ts
git add src/lib/i18n/format.test.ts
git commit -m "feat(i18n): centralize date formatting with locale support

Centralize date/time formatting through i18n helpers:
- Add formatAbsoluteDate, formatAbsoluteDateTime, formatRelativeTime formatters
- Support configurable locale and timezone with validation
- Ensure hydration-safe output (server and client produce identical output)
- Include comprehensive tests for locales, timezones, edge cases, and security
- Maintain backward compatibility with existing formatDate function

Addresses #50"
Write-Host "Branch feat/format-dates-with-reviewer-locale-settings committed" -ForegroundColor Green

# Issue 22: Display evidence verification provenance
Write-Host "`n=== Issue #22: Display evidence provenance ===" -ForegroundColor Cyan
git checkout develop
git checkout -b feat/display-evidence-verification-provenance
git add src/lib/domain/types.ts
git add src/lib/evidence/provenance.ts
git add src/lib/evidence/provenance.test.ts
git add src/components/evidence-controls.tsx
git add src/components/evidence-controls.test.tsx
git commit -m "feat(evidence): display verification provenance

Show evidence verification source and metadata:
- Add EvidenceProvenance type with network, manifest, verification time, source
- Implement provenance validation (network allowlist, timestamp validation)
- Display network, manifest version, verification time, and source identifier
- Show stale indicator for verifications older than 7 days
- Include tests for validation, stale detection, and display
- Render provenance as read-only text, never editable

Implements #22"
Write-Host "Branch feat/display-evidence-verification-provenance committed" -ForegroundColor Green

# Issue 49: Add spec snapshot filters
Write-Host "`n=== Issue #49: Add spec snapshot filters ===" -ForegroundColor Cyan
git checkout develop
git checkout -b feat/add-spec-snapshot-comparison-filters
git add src/lib/specs/filters.ts
git add src/app/specs/page.tsx
git add src/app/specs/page.test.tsx
git commit -m "feat(specs): add snapshot comparison filters

Add filters for specs snapshot comparison:
- Filter by state (added, changed, deprecated, removed, unchanged)
- Filter by maturity (draft, fcp, stable)
- Filter by coverage (covered, partial, missing)
- Persist filters in URL query params for shareability
- Support keyboard navigation and accessibility
- Include comprehensive tests for filter logic and security
- Show empty state when filters match nothing

Implements #49"
Write-Host "Branch feat/add-spec-snapshot-comparison-filters committed" -ForegroundColor Green

# Push all branches
Write-Host "`n=== Pushing all branches ===" -ForegroundColor Cyan

git checkout feat/preserve-report-filters-across-finding-navigation
git push -u origin feat/preserve-report-filters-across-finding-navigation
Write-Host "Pushed feat/preserve-report-filters-across-finding-navigation" -ForegroundColor Green

git checkout feat/format-dates-with-reviewer-locale-settings
git push -u origin feat/format-dates-with-reviewer-locale-settings
Write-Host "Pushed feat/format-dates-with-reviewer-locale-settings" -ForegroundColor Green

git checkout feat/display-evidence-verification-provenance
git push -u origin feat/display-evidence-verification-provenance
Write-Host "Pushed feat/display-evidence-verification-provenance" -ForegroundColor Green

git checkout feat/add-spec-snapshot-comparison-filters
git push -u origin feat/add-spec-snapshot-comparison-filters
Write-Host "Pushed feat/add-spec-snapshot-comparison-filters" -ForegroundColor Green

Write-Host "`n=== All branches created and pushed successfully ===" -ForegroundColor Green
git branch -v

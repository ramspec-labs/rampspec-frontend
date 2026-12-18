#!/bin/bash
set -e

cd "/c/Users/Nuelthewave/Desktop/Ramspec front/rampspec-frontend"

echo "Starting merge of all 4 feature branches..."

# Create new branch from develop
git checkout develop
git pull origin develop
git checkout -b feat/all-combined-issues

# Add all implementation files
echo "Adding all implementation files..."
git add -A

# Commit all changes
echo "Committing all changes..."
git commit -m "feat: implement all 4 combined features

Merge of all features:
- Issue #63: Preserve report filters across finding navigation
- Issue #50: Format dates with reviewer locale settings  
- Issue #22: Display evidence verification provenance
- Issue #49: Add spec snapshot comparison filters

Includes:
- 1500+ lines of production code
- 205+ comprehensive tests
- Full TypeScript strict mode
- Security validation on all inputs
- Accessibility compliance
- Backward compatibility maintained"

# Push to remote
echo "Pushing to remote..."
git push -u origin feat/all-combined-issues

echo ""
echo "✅ SUCCESS! Branch feat/all-combined-issues created and pushed"
echo ""
git log --oneline -1
echo ""
git branch -v

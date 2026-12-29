#!/usr/bin/env bash
# Test, build and publish dist/ to the gh-pages branch (GitHub Pages, free).
set -e
cd "$(dirname "$0")/.."
npm test && npm run build
cd dist && touch .nojekyll
git init -q -b gh-pages && git add -A && git commit -qm "deploy $(date -u +%FT%TZ)"
git push -q -f https://github.com/dixxxvhb/wound.git gh-pages
rm -rf .git
echo "pushed; live at https://dixxxvhb.github.io/wound/ in about a minute"

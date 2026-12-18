#!/bin/bash

# HelpDot - Whenever an article is moved/renamed/deleted we should verify that
# we have added a redirect link for it in redirects.csv. This ensures that we don't have broken links.
set -eu

declare -r BASE_SHA="${1:?Usage: enforceRedirect.sh <base-commit>}"
declare -r RED='\033[0;31m'
declare -r GREEN='\033[0;32m'
declare -r NC='\033[0m'

declare -r ARTICLES_DIRECTORY="docs/articles"
declare -r REDIRECTS_FILE="docs/redirects.csv"

hasRenamedOrDeletedArticle=false
hasModifiedRedirect=false

ARTICLE_CHANGES="$(git diff --name-status "$BASE_SHA" HEAD -- "$ARTICLES_DIRECTORY")"
if grep -q -E "^(R|D)" <<< "$ARTICLE_CHANGES"; then
    echo "Articles have been renamed/moved/deleted"
    hasRenamedOrDeletedArticle=true
fi

REDIRECT_CHANGES="$(git diff --name-status "$BASE_SHA" HEAD -- "$REDIRECTS_FILE")"
if grep -q -E "^M" <<< "$REDIRECT_CHANGES"; then
    echo "Redirects.csv has been modified"
    hasModifiedRedirect=true
fi

if [[ $hasRenamedOrDeletedArticle == true  && $hasModifiedRedirect == false ]]
then
    echo -e "${RED}Articles have been renamed or deleted. Please add a redirect link for the old article links in redirects.csv${NC}"
    exit 1
fi

echo -e "${GREEN}Articles aren't moved or deleted, or a redirect has been added. Please verify that a redirect has been added for all the files moved or deleted${NC}"
exit 0

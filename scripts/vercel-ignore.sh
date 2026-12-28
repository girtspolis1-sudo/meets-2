#!/bin/sh
# Vercel "ignoreCommand" (vercel.json): exit 0 = no deployment, anything else = build.
# Every production deployment makes Vercel store many pages again (ISR writes, limited on
# Hobby), so a commit that cannot change the website is not deployed:
#  - only database, import functions, tests, CI or notes changed since the previous commit;
#  - the commit message has [skip deploy] (its changes go out with the next deployment).
git log -1 --pretty=%B | grep -qF '[skip deploy]' && exit 0
git diff --quiet HEAD^ HEAD -- . ':(exclude)supabase' ':(exclude)tests' ':(exclude).github' ':(exclude)database' ':(exclude)*.md' && exit 0
exit 1

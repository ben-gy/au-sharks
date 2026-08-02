# Shark Incidents — Build Review

This file exists only to create a reviewable PR. All code is already deployed on `main`.

**Merge this PR to acknowledge the build.** Closing without merging is also fine.

## Links

- **GitHub Pages:** https://ben-gy.github.io/au-sharks/ *(redirects to the custom domain)*
- **Custom domain:** https://au-sharks.benrichardson.dev *(live)*

## What it is

Every recorded shark–human incident in Australia from 1791 to 2022 (all 1,196,
from the Australian Shark-Incident Database), mapped by place, species, activity
and outcome. The signature story: incidents rose to record highs while the share
that prove fatal fell from ~1 in 3 before 1940 to ~1 in 10 today.

## DNS + cert

DNS (Cloudflare `benrichardson.dev` zone) and the TLS cert were provisioned at
build time. The site returns 200 over HTTPS at the custom domain.

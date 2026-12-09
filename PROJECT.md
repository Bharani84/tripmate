# Project memory

Read this first, every session. Keep it short: one line per fact. The full spec is `TripMate_Project_Prompt.md` (project files). This file holds only the plan, the decisions, what each change affects, and the mistakes to avoid.

## 1. What we're building
One app for everyday family life and every trip: reminders, shopping, trip plans, packing and shared money. It's for one person, a family of mixed ages, friends, and trip organizers. Simple enough for a child or a grandparent.

Name: **not final** (working name Tripmate). See section 7.

## 2. How we work (every change)
1. Find the step in the build plan (section 4). Build only that step.
2. **Show the mockup first.** Before coding a step, add or update its screens in the mockup and get the user's OK. Only then implement.
3. Before coding, check section 5 (what this touches). Re-check every listed screen after the change.
4. Code goes in a shared piece first (`src/lib`, `src/ui`) and the screens reuse it. Don't copy code into a screen.
5. Tests for logic in `src/lib` (`npm test`). Lint and typecheck before done (see AGENTS.md).
6. Add one line to section 6 for any decision, including "we chose not to". Add one line to section 9 for any mistake made twice.
7. One small PR per step.

## 3. Screen map (UI structure)
```
Home: one list from Family and every trip (chips: All · Family · each trip)
  ├ Next / Today / Tomorrow reminders (tag = space, "for X · from Y")
  └ To buy, all lists
Spaces: Family card (opens first) + one card per trip + New trip
  Family: Reminders · Shopping · People
  Trip:   Plan · Vote · Pack · Buy · Money        (⋯ = name, people, copy, tickets)
    Plan: days → stay line → plans (time, how long, tags) → Completed/Skipped folds
      Plan sheet: place + directions · booking · Plan B · cost · how long
                  · tickets · checklist · remind me · who's going · Move / Fixed
      Day route: map + stops + Google/Apple Maps + share
    Vote: polls → add winner to the first free gap
    Pack: Everyone brings · Shared · Only me
    Buy:  this trip / all lists → "Bought" sheet → Money
    Money: estimate · spent so far · expenses · settle up
Settings: profile, people, theme colour, notifications
```
Shared patterns (use these, don't invent new ones): collapsible card with count + chevron, "+ Add" inside its card, bottom sheet, toast with Undo, round tick, small coloured space tag, switch row.

## 4. Build plan (one step at a time)
Done means merged and checked on a phone.

| # | Step | Reuses | Status |
|---|------|--------|--------|
| 0 | Sign-in, name, theme, Home "My Day", installs as an app | — | done |
| 1 | Reminders: repeat, ring times, for others with accept/decline, invites | 0 | done |
| 2 | Shopping list: mic, swipe to clear, shops | 0 | done |
| 3 | **Spaces**: Family (default) + trip cards; every reminder and item gets `space_id` | 1, 2 | next |
| 4 | One Home across spaces: tags, chips, "for X · from Y" | 1, 2, 3 | |
| 5 | Trip basics: dates, from, people inside the trip, kids, copy a trip; view-only trip link (no sign-up) | 3 | |
| 6 | Day plan: timed flow (drive + walk + time there + kids), set time vs "right after" | 5 | |
| 7 | Change of plans: Move day, Fixed, Plan B, skip me / skip for all, first-free-gap rule | 6 | |
| 8 | Stays: check-in/out shown on each night | 6 | |
| 9 | On any plan: checklist, Remind me (uses 1), tickets, time zones | 1, 6 | |
| 10 | Maps: directions per plan, day route, Google/Apple links | 6, 8 | |
| 11 | Vote: polls, dates poll, "I'm in", winner into the plan | 6, 7 | |
| 12 | Pack tab (same list component as 2) | 2, 5 | |
| 13 | Buy → Money: bought sheet, expenses, split, settle up | 2, 5 | |
| 14 | Trip estimate | 6, 8, 13 | |
| 15 | Whole trip offline + sync (free; start the offline copy of tickets in 9) | all | |
| 16 | Fun notifications, push on phones | 1, 9 | |
| Later | Weather + Plan B nudge, emergency card, trip recap, other currencies | | |

## 5. What touches what (re-check these after a change)
| If you change… | Re-check |
|---|---|
| Reminder model or ring times | Home, Reminders, Remind me on plans, invites, notifications |
| Item/list model | Shopping, Home "To buy", Pack, Buy, Bought → Money |
| Spaces / `space_id` / row-level security | every list, Home chips, invites, sharing |
| People on a trip | going counts, per-person costs, split, votes, remind others, pack ticks |
| Schedule engine (`schedule`, first free gap) | day times, clashes, "closes at", Move, Vote winner, route order, estimate |
| Times / time zones | plan rows, reminders, route times, "your time" lines |
| Shared UI pieces (`src/ui`) | every screen using them; check 390px phone and web |
| Theme colour | every accent; fixed colours stay (person colours, green done, red delete) |

## 6. Decisions (newest first)
| Date | Decision | Why / what we said no to |
|---|---|---|
| Dec 9 | Every step: mockup first, user OKs it, then code | User asked; avoids building the wrong thing |
| Dec 9 | Name search continues; working name stays Tripmate (crowded in App Store) | Ourgo/Troopy/All Going rejected: not catchy |
| Dec 9 | Look like a top-tier native app; real map in the app (MapKit / Google Maps) | User: "not a mock-up feel" |
| Dec 9 | No "flight" or other plan types. Any plan has tickets, checklist, remind me | One flow for everything; types add screens and confusion |
| Dec 9 | A plan's time is in its place's zone; show "your time" when different | Parents flying from India, son in the US |
| Dec 9 | Pack is a trip tab: Plan · Vote · Pack · Buy · Money | Packing is per trip; fits the existing item model |
| Dec 9 | Later: weather, emergency card, recap, currencies | Not needed for the first version |
| Dec 9 | Every plan keeps an optional cost (per person or group); estimate on Money | Know the total before going |
| Dec 9 | Skip for one person vs skip for all (organizer); Vote tab | Groups split up and decide together |
| Dec 9 | One Home for all spaces, filter chips; each row tagged with its space | One place to look, no app jumping |
| Dec 9 | One database, every row has `space_id`, row-level security | Scales to many users; no database per family |
| Dec 9 | "Bought" asks price and who paid, then goes to Money | No double entry |
| Dec 9 | Spaces as cards; Family is the default | Family and trips side by side |
| Dec 9 | Times are real: drive + park/walk + time there + kids extra | Learned from real road trips |
| Dec 7 | Build the app first with Expo (one code: iPhone, Android, web) | Replaced "Next.js web first" |
| Dec 7 | Pearl white theme, teal #0E7F86, Inter only, minimal text | Chosen by the user |

## 7. Name and domain (open)
Short .com names are all taken. Checked Dec 9 (free = not registered that day):
- Free: heytripmate.com, gettripmate.com, usetripmate.com, hellotripmate.com, tripmatehq.com (all also .app); tripowl.app, tripkite.app, joytrip.app, readytrip.app
- Rejected by user: ourgo, troopy, allgoing (not catchy). "TripMate" already used by 5+ App Store apps.
- Taken (.com and .app): tripmate, bunchly, ourly, tagalong, kinly, roamly, triply, tripsy, crewly, letsgo, wego, packly, mately, and about 60 more

## 8. Testing and launch (notes for later)
- Now: private use only (you + wife). Web app installs to the Home Screen; Android via an EAS internal build (free); iPhone dev build with a free Apple ID lasts 7 days. Pay Apple's $99 only when others need it.
- At 70–80% done: brand, pricing, marketing. Research: `research/Trip app market research.md` (project files).
- Pricing bet: free core (lists, trips, voting, splitting, offline); Family Plus about $4.99/mo or $39.99/yr for the whole household; Trip Pass about $6.99 per trip. Never charge for basic splitting (Tricount is free).
- First markets: Canada, US, UK, Australia; India as free guests. Languages: English + Canadian French first, then Hindi/Punjabi, Spanish. No built-in translator; a "show to driver" address card.
- Growth: trip invite links; community trip clubs (Brampton 55+ clubs, Meetup groups); agents as referral partners only.

## 9. Mistakes not to repeat
- A plan added or moved went to the end of the day. Always use the first-free-gap rule.
- Plans with no length showed "0 min" and empty time cards. Hide zero lengths.
- Long cards were cut off inside scrolling lists. Children of a scrolling column must not shrink.
- Lists that should behave the same drifted apart. Change the shared component, not one screen.
- Helper sentences crept under titles. Spec 7: short labels only.
- Expo APIs change each SDK. Read the versioned docs first (AGENTS.md).
- Times stored without a zone break reminders across countries. Store local time + zone.

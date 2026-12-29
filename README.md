# Chhutti

Finds the best days to take leave around the holidays of 2027. *Chhutti* is the
Hindi word for time off.

**[Open Chhutti](https://dhritidipta.github.io/chhutti/)**

![A plan that turns 12 days of leave into 36 days off, marked on a wall calendar](docs/plan.jpg)

## What it is for

A few days of leave go much further next to a holiday and a weekend, but finding
those spots by hand means going through the whole calendar. In 2027, three days of leave in March give nine days off, because Holi falls on a
Tuesday and Good Friday closes the same week. Chhutti looks through the whole
year for chances like that and spends your leave on the best ones.

## Use it

Open [the website](https://dhritidipta.github.io/chhutti/). For a copy that works offline, download
`chhutti.html` from the [latest release](https://github.com/Dhritidipta/chhutti/releases/latest) and open it in a
browser. Your plan stays in that browser and is sent nowhere.

1. Fill in the sentence at the top: how much leave you have, which days your
   office is closed, whose holidays it follows and what kind of breaks you like.
2. Under **Holidays my office gives**, untick the ones it works through.
3. Click a working day once if you are taking it off for sure, or twice if you
   must work that day. The plan is worked out again around it.
4. Copy a ready-made leave request, or save the breaks as a calendar file.

## Holiday lists

| List | Source |
|---|---|
| Central government | [DoPT gazetted holidays for 2027](https://www.staffnews.in/2026/07/list-of-holidays-for-the-year-2027-gazetted.html) |
| Karnataka | [DPAR 12 HHL 2026](https://www.sarkarijobs.com/government-holidays/india-2027/karnataka/) |
| Tamil Nadu | [G.O. (Ms.) No. 613](https://www.outlookmoney.com/news/tamil-nadu-holiday-list-2027-check-full-list-of-public-holidays-for-government-offices-banks) |
| Telangana | [G.O. Rt. No. 1743](https://telanganatoday.com/here-is-the-government-holiday-list-for-2027) |
| West Bengal | [Notification 4418-F(P2), List I](https://wbxpress.com/holiday-list-west-bengal-government-employees-2027/) |

Eid, Bakrid and Muharram depend on the moon and can move by a day. Check your
own office's list before you book anything.

To add a list or another year, edit `src/holidays.js`.

## How the plan is made

Moving leave around never changes the total number of days off, only how they
join up. So each break is given a worth that grows with its length, and how fast
it grows depends on the kind of breaks you asked for.

The planner then lists every stretch that leave could turn into one unbroken
break and picks the best set that fits your budget, using dynamic programming
(weighted interval scheduling). The result is the true best under those rules,
not a guess, and the tests check it against an exhaustive search. Breaks are kept
at least 12 days apart so they don't bunch up.

## Develop

Needs Node 22 or later.

```
npm install
npm test
npm run build    # writes dist/index.html
```

## Releases

Every push to `main` runs the tests and updates the website. To release, raise the version in
`package.json` in your change. When that reaches `main`, GitHub makes the release with
its notes and download. A version that is already out is never replaced.

## Licence

MIT. The Baloo 2 font is under the SIL Open Font License; its licence is in
`src/fonts/`.

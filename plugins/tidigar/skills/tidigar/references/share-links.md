# Tidigar share link specification

See [sharing a roadmap as a link](https://tidigar.com/guides/sharing) for the Share link dialog.

Public pre-release specification, versions 1 and 2. A readable link carries
an editable roadmap as plain text records and opens without an account.

Hamacher Software AB publishes this specification under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The keywords **MUST**, **MUST NOT**, **SHOULD** and **MAY** are normative.
The roadmap model, its field rules and limits are defined in the
[Tidigar Roadmap Interoperability Specification](https://tidigar.com/agents/docs/file-format.md).

## Link format

```text
https://open.tidigar.com/s#t=1;<record>;<record>;…;e
```

Links open in the web app or in an installed Tidigar app that claims the link
(and also work on `/t#t=1;…;e` for Christmas tree, `/d#t=1;…;e` for Drive, and
`https://embed.tidigar.com/#t=1;…;e` for embeds).
Until the opener is deployed, use `https://app.tidigar.com/#t=1;…;e` for the web app.

- The fragment starts with `t=1` or `t=2`. Records follow, each after a `;`, as
  `key=value` or a one-letter flag, in any order. `;e` ends the link (`;end` is
  also accepted leniently).
- The whole link SHOULD stay within **2,000 characters**: the fragment within
  **1,900**. Share larger roadmaps as project files.
- Browsers keep the fragment on the device when requesting the page.

## Records

| Record                  | Holds                                                         |
| ----------------------- | ------------------------------------------------------------- |
| `n=Name`                | the roadmap's name, required                                  |
| `d=Text`                | its description                                               |
| `y=2026`                | its year, required: the year of every `MM-DD` date            |
| `w`                     | plans in work days: Monday to Friday, without periods         |
| `u=thousands`           | display costs in thousands                                    |
| `k=SEK`                 | the plan currency for estimated costs, when present           |
| `r=KEY`                 | the reference key prefix, up to 10 capital letters and digits |
| `m1=Team:Design+Build`  | a dimension and its options, in order                         |
| `a1=title,start,days,…` | an activity                                                   |
| `s1=title,date,…`       | a milestone                                                   |
| `p1=title,start,days`   | a period                                                      |
| `v=timeline,…`          | the view the roadmap opens in                                 |
| `c=3.1.1`               | the number of activities, milestones and periods              |

Numbered records count from 1: `a1`, `a2`, … A link MUST NOT skip a number,
and `c=` MUST give the counts, so a missing record or a cut link is noticed.

### Activities

```text
a3=Install_new_unit,11-02,5,Installer+Install,a=a2+s2,50p,d=Ask_for_permits
```

- **Title**, then **start** (`MM-DD` always uses `y`; `YYYY-MM-DD` can use
  any year), then **days** (`1` for a single day) or an inclusive **end date**
  (`MM-DD` or `YYYY-MM-DD`, e.g. `03-13`). Work-day plans skip weekends and
  periods. For undated work use `-,-` for start and days, as in
  `a1=Request_quotes,-,-`.
- Then, in any order:
  - **Options** by name, `+`-separated, one per dimension in `m1`, `m2`, …
    order. When a name belongs to several dimensions, its position selects
    the dimension: with `m1=Team:Network+Servers` and
    `m2=Phase:Inventory+Network`, `Network+Network` sets both Team and Phase
    to Network. Empty positions are allowed: `+Network` sets only Phase.
    Unique names also work in any order. To select a dimension explicitly,
    write `Team:Network` or `Phase:Network`; the prefix takes priority over
    position. If a shared name does not match its position, Tidigar reports
    the ambiguity and uses the first matching dimension.
  - **Dependencies** after `a=`, `+`-separated, by key, such as
    `a=a1+s2+p1` (`after=` is accepted leniently). The activity starts after
    each ends, or on a milestone's date; `a=a1:50` lets it start once 50% of
    `a1`'s planned days have passed (`0`, `25`, `50` or `75`). Links involving
    undated activities preserve dependency order without constraining dates or
    allowing overlap shares. Dependencies MUST NOT form a cycle.
  - **Estimated cost** as `c=1250000` (`cost=1250000` accepted leniently) in
    the currency’s minor units. Set the plan currency with `k=SEK` (also
    supports EUR, USD, GBP, NOK and DKK). Omit the field for an unestimated
    activity.
  - **Resources** as `r=person:Per+item:Test_Hall`: `+`-separated, each a
    kind, `person` or `item`, then a name. A link keeps only the names; a
    reader shows them as text that links to no team or inventory. At most 50.
  - **Progress** as `0p`, `25p`, `50p`, `75p` or `100p`. An option whose
    name looks like this is written with its dimension, such as `Size:50p`.
  - `d=` carries the activity's [Markdown source](https://tidigar.com/agents/docs/file-format.md#item-activity).
    Preserve whitespace and line breaks with the text escapes below. The
    fragment limit applies to the whole link.

### Milestones and periods

```text
s1=Heat_pump_in_operation,11-09,a=a3
s2=Contract_signed,10-30,f
p1=Autumn_break,10-26,5
```

- A milestone has a title and a date, or `-`, then `a=` and what it waits
  for, and optionally `r=` resources as an activity's; `f` marks an event on a set date (`fixed` accepted leniently), such as a
  decision.
- A period is a titled band across the timeline, such as a holiday: title,
  start and days (or inclusive end date). It is time off, without work days.

### Dimensions and the view

- `m1=Team:Household+Installer` defines ordered options with standard colors.
- `v=` selects `timeline`, `board`, `list`, `flow`, `dashboard`, `wheel`, `agenda`, `calendar`, `run` or `todo`. Use dimension names and
  dates, as in `v=timeline,color:Team,group:Phase,start:10-01,end:12-31` (and
  `sum:Phase`, alias `summarize:`, for timeline summarization). Board uses
  `rows:` and `columns:`. Add `costs` to show totals, with optional List
  grouping as in `v=list,costs,cost-group:Team`.
- Timeline layout is `classic` (one activity per row, fixed labels and reference
  keys) or `compact` (shared rows). Styles are `minimal`, `airy`, `contrast`
  and `terminal`. A layout or style alone selects the timeline, as in `v=classic`.

Use `progress` for rows or columns and `color:progress` or
`color:follow-up-status` for color (`@` is also accepted leniently). Links omit
assignee settings.

### Text

- `_` is a space.
- In a title, a note or a name, UTF-8 percent-encode all unsafe/Markdown
  characters (`%` `%25`, `~` `%7E`, `;` `%3B`, `/` `%2F`, `,` `%2C`, `+` `%2B`,
  `_` `%5F`, `&` `%26`, `#` `%23`, `"` `%22`, `'` `%27`, `<` `%3C`, `>` `%3E`,
  backtick `%60`, `(` `%28`, `)` `%29`, `{` `%7B`, `}` `%7D`, `[` `%5B`, `]`
  `%5D`, vertical bar `%7C`, backslash `%5C`, `^` `%5E`, `*` `%2A`, `!` `%21`,
  `?` `%3F`, `@` `%40`, `$` `%24`, line feed `%0A`, carriage return `%0D`, tab
  `%09`) AND all non-ASCII characters (such as `å` `%C3%A5`, `ä` `%C3%A4`,
  `ö` `%C3%B6`, `–` `%E2%80%93`) so emitted URLs are pure RFC 3986 ASCII
  (`A-Za-z0-9-_.;,+:=%`). In a dimension or option name also escape `:` `%3A`
  and `=` `%3D`. On read, raw non-ASCII is still decoded leniently.
- Titles are up to 180 characters, names up to 100, the roadmap's description
  up to 500.

## Tracking records

Use `t=2` for a readable link with a baseline. Its other
records follow the same grammar as version 1. Tracking fields are
separated with `,` and write missing values as `-`.

- `b=<UTC capture timestamp>,<currency or ->` starts a baseline. It may
  have no rows.
- `b1=<work key or historical UUID>,<activity or milestone>,<start>,<end>,<budget>`
  records one baseline row. Repeat as `b2`, `b3` and so on. The removed
  work's UUID stands in for a work key. Milestones put their planned
  moment in start and leave the end and budget absent. Append optional
  `,<title>,<ref>` fields for the captured strings. A missing title before a
  reference key is `-`. Encode the literal string `-` as `%2D` in either
  field, and use the same text escapes as other readable fields.

Use full dates `YYYY-MM-DD` or local minutes `YYYY-MM-DDTHH:mm` for
tracking values, minor units for budgets, and whole
seconds in the UTC timestamp. Zero survives a copy. Compact copy links
with tracking use `s=2`; other compact links use `s=1`. Full copies
include historical baseline rows and give live records new IDs. The default copy omits tracking and uses `s=1`. To include tracking, turn
off **Leave out the baseline**. A visible-only copy limits baseline
rows to copied records. The readable Timeline setting `baseline` shows the
baseline layer, and compact links keep it. Published screens carry only
tracking approved at publication and used by the view. Both carry only the
active baseline's dates and budgets. Links carry no
actual or forecast values; a reader ignores older `x` records and the
`actuals` Timeline setting.

## Example

```text
https://open.tidigar.com/s#t=1;n=Heat_pump_replacement;y=2026;w;m1=Team:Household+Installer;m2=Phase:Plan+Install;a1=Review_current_system,10-12,3,Household+Plan;a2=Request_quotes,10-15,6,Household+Plan,a=a1;a3=Install_new_unit,11-02,5,Installer+Install,a=a2+s2;s1=Heat_pump_in_operation,11-09,a=a3;s2=Contract_signed,10-30,f;p1=Autumn_break,10-26,5;v=timeline,color:Team,group:Phase;c=3.2.1;e
```

Installation waits for quotes and the signed contract. The work-day timeline
groups by Phase and colors by Team.

## Opening a link

Tidigar opens the roadmap with new record IDs. In the browser it is read-only
until the recipient chooses **Save copy**, which adds it to their library;
the apps add it at once. Reopening a link on a device that kept it selects
that copy.

Activities and milestones get reference keys in link order (`WL-1`, `WL-2`),
using `r=` or a prefix derived from the plan name. The first saved view is
Classic, framed by the earliest and latest activity or milestone dates with
three days of margin on each side. Later periods remain visible. The plan
opens in `v=` when present and Classic by default.

Tidigar reports repairs by record, such as clearing an unknown option or
moving an activity after its dependency. For irremediable input such as
`a1: start "02-30" is not a date`, Tidigar refuses the link and lists every
problem. Repairs preserve all activities, milestones and periods.

Open Tidigar's compressed links (`#s=1.…` or `#s=2.…`) in the app.

## Optional validation

To check a finished link locally:

```sh
node tidigar-link.mjs --validate "<finished URL>"
```

The module reports dates, dependencies, counts, fragment length and corrections.
It leaves the link unchanged. Exit 0 means it opens without corrections. Exit 1
means invalid input, corrections or a fragment over 1,900 characters.

## Building a link from JSON

The [agent guide](https://tidigar.com/agents) links to the Plan JSON v1
schema and local builders. The builders validate the plan and print the link,
dated summary and fragment length, or name the invalid rule and record.
`--read <link>` prints Plan JSON from a `t=1` link. The module exports
`createLink(plan)`, `readLink(link)` and `embedCode(link, title)`.

See [llms.txt](https://tidigar.com/llms.txt) for direct authoring and worked examples.

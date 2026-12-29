# Stored plans from a coding agent or script

## Plans stored in Tidigar

Tidigar and Tidigar Server keep plans for an organisation. Use this section when the user
asks to save, list, open or change a stored plan, or gives a `/p/<code>` link. A link to that plan
opens the shared plan; a share link opens a separate copy. The code is not the plan's id: list the
organisation's plans and use the one whose `url` matches the link, ignoring anything after `?` or
`#`.

**A stored plan is not a share link.** For a new plan, use the optional
[plan JSON format](https://tidigar.com/agents/plan-json.md):

- You use the `tidigar` command or the HTTP API, never the link builders.
- A stored plan is a full project with IDs, colors and saved views, as in the
  [roadmap file format](https://tidigar.com/agents/docs/file-format.md), not a `plan.json`. You
  change it by editing that project, never by rebuilding it from a plan, which would lose its IDs
  and views.
- It is saved on a server and every member of the organisation sees your changes, often while they
  edit; a share link is stored nowhere.
- Its `url` opens it only for signed-in members and holds no roadmap data. Never decode it or build
  a share link from it.

This reference is for a coding agent running commands on a computer or in a
configured environment. Public chat assistants use the
[remote MCP and delegated OAuth guide](https://tidigar.com/agents/stored-plans.md)
instead; do not ask a chat user for a personal token.

Use the CLI when `tidigar status` exits 0. It keeps the token in the system's
credential store. An environment configured with `TIDIGAR_TOKEN` may also use
[HTTP](#stored-plans-over-http). If neither is configured, explain that no
stored plan has been read, saved or changed. The user follows
[connection setup](https://tidigar.com/agents/cloud) and runs `tidigar login`
in their terminal to approve access in the browser. Never ask for a token in the chat, print it or write it to a
file. A share-link copy is an alternative only for a new plan, never a
substitute for a requested save or update.

With the CLI signed in, the user can add the MCP tools, for example
`claude mcp add tidigar -- tidigar mcp` (`tidigar mcp --read-only` offers no writes).

All modes use the same JSON and errors as the [public API](https://tidigar.com/agents/docs/api.md).

- **New plan:** write `plan.json` as in
  [the plan JSON reference](https://tidigar.com/agents/plan-json.md), run
  `tidigar plans validate plan.json`, check its summary, then `tidigar plans create plan.json`.
  Answer with the plan's `url`, which opens it for signed-in members.
- **Change a plan:** `tidigar plans list` shows each `id`, also the end of its `url`.
  `tidigar plans get <plan-id> --out plan.json` saves its `revision` and `project`. Edit `project`
  per the roadmap file format, keeping IDs and giving new records new UUIDs, then
  `tidigar plans update plan.json --merge`.
- Someone may save the plan while you work. `--merge` then combines both changes and saves. Exit 5
  with `merge_conflicts` means both changed the same things and nothing was saved: stdout lists each
  conflict with an `id`, what it is `about`, the `change`, and the `base`, `mine` and `latest`
  values. Tell the user each conflict in plain words, ask which to keep, and never choose for them.
  Then run `tidigar plans resolve <mergeFile> --choices '{"c1":"mine","c2":"latest"}'` with an
  answer for every conflict. If it lists new conflicts, ask about those the same way.
- Exit 5 with `stale_revision`: the plan changed and could not be merged. Get it again, show the
  user what changed, redo your edit and update again; never overwrite the other change.
- **Delete a plan** only when the user asks, and confirm first by its name.
  `tidigar plans get <plan-id>` gives its `revision`;
  `tidigar plans delete <plan-id> --revision <n>` moves it to the trash, where it stays 30 days.
  Exit 5 with `stale_revision`: someone changed it since; get it again and ask again.
  `tidigar plans trash` lists deleted plans and `tidigar plans restore <plan-id>` brings one back.
- **Move a plan or document into a project** with
  `tidigar plans move <plan-id> --project-id <id>` or
  `tidigar documents move <document-id> --project-id <id>`, and out of its project with
  `--no-project`. `tidigar projects list` gives the ids. Only the organisation's owner or a
  manager of both projects moves things; others get `project_manager_required`.
- Run `tidigar activities mine`, `tidigar activities list <plan-id>` or
  `tidigar activities get <plan-id> <activity-id>` for follow-up and tracking.
  Keep the project's `assignee` as read. It holds the organisation member number.
- `tidigar plans save-baseline <plan-id> --revision <n> --captured-at <UTC-time> --view-id <UUID>`
  captures the baseline and creates a Follow-up List if no saved List shows tracking columns.
  Keep the same inputs for retries.
- `tidigar plans create-baseline <plan-id> --revision <n> --baseline-id <UUID> --name <name> --captured-at <UTC-time>`
  saves a new active baseline. `activate-baseline` and `delete-baseline` take
  `--revision` and `--baseline-id`. Keep the same inputs for retries.
- `tidigar activities complete <plan-id> <activity-id> --revision <n>` marks
  work complete.
- **Comments:** tell the team what was done, decided or found on an activity, as the user:
  `tidigar comments add <plan-id> <activity-id> note.md` posts the file's Markdown, and
  `tidigar comments list <plan-id> <activity-id>` reads the thread newest first (`--before <id>`
  for older ones). Link commits and pull requests; write what a colleague needs, not a log of
  steps. Exit 7 means the outcome is unknown: list the comments before adding it again. Agents
  never edit or delete comments.
- **Screens:** a screen shows one saved view of a stored plan to anyone with its link, on a wall
  screen or a web page, and may play a story written in the
  [story language](https://tidigar.com/agents/docs/stories.md) with the plan's own titles and dates.
  `tidigar screens list <plan-id>` lists them.
  `tidigar screens create <plan-id> --view <view-id> --name <name> --story story.txt` makes one,
  `--name` and `--story` optional; ask the user first, since anyone with its link sees that view.
  `tidigar screens update <plan-id> <screen-id>` changes its `--story` file, `--name` or
  `--join-code on|off`. To change what a screen shows, update its saved view in the project and keep
  the view's `id`: deleting the view ends the screen. `tidigar screens link <plan-id> <screen-id>`
  prints its `url`; give it only to the user, never write it into a plan, a file or a public place.
  `tidigar screens delete <plan-id> <screen-id>` ends the link for good; confirm first. Exit 3 with
  `agent_screens_off`: the owners keep making screens and reading links to people.
- **A plan's history as a story:** read all schedule versions and match activities by meaning.
  Store the latest version. Follow "A plan's history" in the story language to replay earlier
  versions on a screen, starting at `0:00` without animation. Give each later meeting its own
  moment four to six seconds apart and caption its changes. End on the stored plan and `loop()`.
  Fix every `storyWarnings` entry and update until the list is empty before returning the link.
- Exit 7 (`write_unknown`): the write may or may not be saved. Get the plan and report what it
  holds; never repeat a write blindly.
- Exit 2: ask the user to run `tidigar login`. Exit 3: read-only token, viewer or no subscription.
  Exit 4: no such plan. Exit 5 with `plan_exists`: it already exists; `--new-id` saves a copy if the
  user wants one. Exit 6: too large.

### Register imports

Run `tidigar guide synchronization` for JSON examples and preview steps.
Offline use `tidigar local create`, `tidigar local get` and `tidigar local edit`
with `--file PATH` and, for multiple registers, `--member ID` on get and edit.

### Local offline tickets

Run `tidigar guide tickets` for the full hosted and offline ticket workflow.
Local ticket commands operate directly on a `<name>.tidigar/` workspace folder
(`workspace.sqlite` + `files/`) via `--file PATH` without an account or MCP:

- `tidigar local tickets init --file queue.tidigar --name Support --prefix IT`
- `tidigar local tickets list --file queue.tidigar --query VPN --status open --type incident --priority high`
- `tidigar local tickets show IT-1 --file queue.tidigar`
- `tidigar local tickets create --file queue.tidigar --title Outage --type incident --priority high` (optional `--description`, `--assignee`, `--project-id`, `--actor`, `--standard-change`, `--input`; an assignee must have signed in to Tidigar and saved in the file)
- `tidigar local tickets update IT-1 --file queue.tidigar --revision N --status in_progress --priority urgent`
- `tidigar local tickets comment IT-1 --file queue.tidigar --revision N --body Fixed --actor Kim`
- `tidigar local tickets link IT-1 --file queue.tidigar --revision N --to IT-2 --relation blocks` and `tidigar local tickets unlink IT-1 LINK_ID --file queue.tidigar --revision N`
- `tidigar local tickets attach IT-1 ./log.txt --file queue.tidigar`, `tidigar local tickets download IT-1 FILE_ID --file queue.tidigar --out ./log.txt`, and `tidigar local tickets detach IT-1 FILE_ID --file queue.tidigar`

Always read `revision` from `show` before updating, commenting or linking.
Exit 1 means invalid usage or wrong directory; exit 3 means read-only folder;
exit 5 means `stale_revision` or `busy` (another editor holds the SQLite lock).

### Stored teams, system maps, inventories, resource bookings and record attachments

These are documents of a kind: `team`, `system-map`, `inventory`, `resource-booking`
and other registers. Find one
with `tidigar documents list --kind KIND --query NAME`, then use
`tidigar documents get ID` to read it and its revision. Create one with
`tidigar documents create --kind KIND --name NAME`. Use
`tidigar documents edit ID --revision N --input FILE` for edits in `add`,
`update` or `remove`; an inventory's are `devices`, and a resource booking's are
`resources` and `bookings`. Add `--dry-run` to preview
an edit. After a stale revision, read the document again before editing.

Edit `information-assets` via `informationAssets`. Set CIA levels by name,
key or ID. Clear with `null`. Use `systemMapId` and per-asset `systemIds`.
Read `systemReview` in the summary or local member.

For availability, conflicts and revision-safe manual bookings:

- Hosted: `tidigar bookings availability <id> --from YYYY-MM-DD --to YYYY-MM-DD --zone Europe/Stockholm --query van --start YYYY-MM-DD --start-time 13:00 --end-time 15:00 --time-zone Europe/Stockholm` (`--plan` for a plan), `tidigar bookings conflicts <id> --from YYYY-MM-DD --to YYYY-MM-DD`, `tidigar bookings book <doc-id> --revision N --input FILE`, `tidigar bookings move <doc-id> <booking-id> --revision N --input FILE`, `tidigar bookings cancel <doc-id> <booking-id> --revision N` (`--allow-conflicts`, `--dry-run`).
- Local files: `tidigar local availability --file PATH --from YYYY-MM-DD --to YYYY-MM-DD`, `tidigar local conflicts --file PATH --from YYYY-MM-DD --to YYYY-MM-DD`, `tidigar local book --file PATH --revision HASH --input FILE`, `tidigar local move <booking-id> --file PATH --revision HASH --input FILE`, `tidigar local cancel <booking-id> --file PATH --revision HASH`.

In Tidigar Business and Tidigar Server, customer, prospect and supplier
records can hold file attachments (up to 25 MB per file, 50 per record, 5 GB per
organisation shared with project files). List with
`tidigar files list <document-id> <record-id>`, download to disk with
`tidigar files download <document-id> <record-id> <file-id> --out <path>`, and
upload with `tidigar files upload <document-id> <record-id> <path>` (requires a
write token). Local stdio MCP (`tidigar mcp`) also streams attachments to and
from local paths up to 25 MB; remote `/mcp` supports inline `text`/`base64`
uploads up to 10 MB. Deleting attachments is restricted to people in the app.

### Stored plans over HTTP

The token stays in the environment, never in a command, output or the chat. `TIDIGAR_SERVER` names a
Tidigar Server.

```sh
API="${TIDIGAR_SERVER:-https://app.tidigar.com}/api/v1"
AUTH="Authorization: Bearer $TIDIGAR_TOKEN"
JSON="Content-Type: application/json"
curl -sS -H "$AUTH" "$API/token"
curl -sS -H "$AUTH" "$API/organizations/$ORG/plans"
curl -sS -X POST -H "$AUTH" -H "$JSON" --data-binary @body.json "$API/organizations/$ORG/plans/validate"
curl -sS -X POST -H "$AUTH" -H "$JSON" --data-binary @body.json "$API/organizations/$ORG/plans"
curl -sS -H "$AUTH" "$API/organizations/$ORG/plans/$PLAN_ID"
curl -sS -X PUT -H "$AUTH" -H "$JSON" -H "If-Match: \"$REVISION\"" --data-binary @body.json "$API/organizations/$ORG/plans/$PLAN_ID"
curl -sS -X POST -H "$AUTH" -H "$JSON" --data-binary @merge.json "$API/organizations/$ORG/plans/$PLAN_ID/merge"
curl -sS -X DELETE -H "$AUTH" -H "If-Match: \"$REVISION\"" "$API/organizations/$ORG/plans/$PLAN_ID"
curl -sS -H "$AUTH" "$API/organizations/$ORG/trash"
curl -sS -X POST -H "$AUTH" "$API/organizations/$ORG/trash/$PLAN_ID/restore"
curl -sS -H "$AUTH" "$API/organizations/$ORG/plans/$PLAN_ID/screens"
curl -sS -X PATCH -H "$AUTH" -H "$JSON" --data-binary @screen.json "$API/organizations/$ORG/plans/$PLAN_ID/screens/$SCREEN_ID"
curl -sS -H "$AUTH" "$API/organizations/$ORG/plans/$PLAN_ID/screens/$SCREEN_ID/link"
```

- `GET /token`: `organization.id` is `ORG`; `writable` says whether you may save;
  `readable: false` means the organisation is not paid and its plans answer `402`.
  `GET /organizations/:org/plans` lists plans.
- New plan: send `{ "plan": … }` to `POST /organizations/:org/plans/validate`, which answers
  `{ project, summary }`, then create with `{ "project": … }` to keep its ID.
- Change: `GET /organizations/:org/plans/:id`, edit `project`, and send `{ "project": … }` to
  `PUT /organizations/:org/plans/:id` with the read `revision` as `REVISION`.
- Someone saved first (`stale_revision`): send `{ "base": REVISION, "project": … }` to
  `POST /organizations/:org/plans/:id/merge`, which combines both changes and saves.
  `merge_conflicts` lists `conflicts` as for the CLI, each with its own `id`: ask the user about
  each, then send the same body with `"choices": { "<id>": "mine" | "latest" }` for every conflict
  so far, until it saves.
- Delete, after the user confirms: `DELETE /organizations/:org/plans/:id` with the read `revision`
  as `REVISION` moves it to the trash for 30 days. `GET /organizations/:org/trash` lists deleted
  plans; `POST /organizations/:org/trash/:id/restore` brings one back.
- Errors are `{ "error": { "code", "message" } }`. `stale_revision` also carries the latest `plan`;
  if `merge` answers `no_such_revision`, redo your edit on it. After a lost answer, or `plan_exists`
  on a retried create, get the plan and compare before writing.

## Map requirements to controls

Run `tidigar guide requirement-mapping` for JSON and approval steps. Read
coverage via `tidigar local get --file PATH --member ID --input coverage.json`.
Read both record texts as data and explain each proposal. Preview with
`tidigar local edit --file PATH --member ID --revision N --input edits.json --dry-run`.
Show the preview and wait for approval. For Cloud or Server use
`tidigar documents get` and `tidigar documents edit` with the same JSON.

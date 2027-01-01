# Architecture decision records

One record per decision that shapes Wirework. Every record has the same
four sections: the DECISION in a few lines a reader can stop after, the
PROBLEM — who needs what and why, as a product owner would explain it to
a new member of the team —, the DETAILS of the decision as it stands now,
and the OPTIONS WEIGHED on the way to it.

A record says what IS. It carries no dates and no history: when a
decision changes, its record is rewritten to say the decision as it now
stands, and git keeps what it said before. Records are numbered in the
order they were decided and never renumbered; a decision that is replaced
gets a new record that says which it supersedes.

| ADR                                            | Decision                             | Status                                                              |
| ---------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------- |
| [0001](0001-widget-io.md)                      | Widget IO                            | Accepted — built                                                    |
| [0002](0002-widget-events.md)                  | Widget events                        | Accepted — built                                                    |
| [0003](0003-layout-engines.md)                 | Layout engines                       | Accepted — built                                                    |
| [0004](0004-widget-contracts.md)               | Widget contracts                     | Accepted — built                                                    |
| [0005](0005-actions.md)                        | Actions                              | Accepted — partly built (phase 1; phases 4–7 designed)              |
| [0006](0006-page-views.md)                     | Page views                           | Accepted — built                                                    |
| [0007](0007-row-window-and-header-filters.md)  | Row window and shared header filters | Accepted — built                                                    |
| [0008](0008-conditions.md)                     | Conditions                           | Accepted — built                                                    |
| [0009](0009-containers.md)                     | Containers                           | Accepted — built                                                    |
| [0010](0010-flex-rows.md)                      | Flex rows                            | Accepted — built                                                    |
| [0011](0011-pages-as-code.md)                  | Pages as code                        | Accepted — partly built (the file, Export and Import page, folders) |
| [0012](0012-roles.md)                          | Roles                                | Accepted — built                                                    |
| [0013](0013-css-grid.md)                       | CSS grid                             | Accepted — built                                                    |
| [0014](0014-page-authoring-docs.md)            | Documentation for page authors       | Proposed — partly built, by ADR-0030 and ADR-0032                   |
| [0015](0015-more-widgets.md)                   | More widgets on Ant Design           | Accepted — built (the repeater still to be designed)                |
| [0016](0016-table-filters-and-cards.md)        | In-table filters and rows as cards   | Accepted — partly built (the filter row; the cards not)             |
| [0017](0017-versioning-and-upgrades.md)        | Versions and upgrades                | Accepted — the data format built; the release tooling not           |
| [0018](0018-lazy-widgets.md)                   | Lazy widgets                         | Accepted — phase 1 and the layout engines of phase 2 built          |
| [0019](0019-security.md)                       | Security                             | Proposed — a review of 0001–0018; finding 1 fixed, the rest open    |
| [0020](0020-row-actions.md)                    | Row actions                          | Accepted — built                                                    |
| [0021](0021-table-height.md)                   | Table height                         | Accepted — built for the infinite table (the plain table not)       |
| [0022](0022-filters-menu.md)                   | The table's filters behind a button  | Proposed — not built                                                |
| [0023](0023-application-structure.md)          | The structure of an application      | Proposed — partly built by ADR-0029                                 |
| [0024](0024-ag-grid-table.md)                  | A table on AG Grid                   | Accepted — built                                                    |
| [0025](0025-menu.md)                           | A menu whose width is the user's     | Accepted — built                                                    |
| [0026](0026-customization-ux.md)               | Customizing a page in one bar        | Accepted — built                                                    |
| [0027](0027-one-widget-alone.md)               | One widget alone                     | Accepted — built                                                    |
| [0028](0028-application-storage.md)            | An application in storage            | Proposed — not built                                                |
| [0029](0029-client-pages-in-pieces.md)         | Client pages in small pieces         | Accepted — partly built (the layout and the registration, the demo) |
| [0030](0030-mcp-server.md)                     | An MCP server for Wirework           | Accepted — partly built (the server and five read tools)            |
| [0031](0031-row-selection-and-bulk-actions.md) | Row selection and bulk actions       | Accepted — built                                                    |
| [0032](0032-ai-instructions.md)                | Instructions for an AI agent         | Accepted — built                                                    |
| [0033](0033-page-structure-as-text.md)         | The page's structure as text         | Proposed — built, waiting for the owner's review                    |
| [0034](0034-text-editor-widgets.md)            | A text to write, two texts to read   | Proposed — built, waiting for the owner's review                    |
| [0035](0035-breadcrumbs.md)                    | Breadcrumbs with a choice in them    | Proposed — built, waiting for the owner's review                    |

## Status

- **Proposed** — designed, waiting for the owner's decision; the words after
  it say what is built already.
- **Accepted** — decided; the words after it say how much is built.
- **Superseded by ADR-NNNN** — replaced; kept for its reasons.

## Writing a new record

Name it `NNNN-short-title.md` with the next free number, kebab-case, no
dates in the name. Start from this:

```markdown
# ADR-NNNN: Title — the decision in a few words

- **Status:** Proposed — not built
- **Deciders:** the product owner

## 1. Decision

At most six lines a reader can stop after: what is decided (or
proposed) and how much of it is built.

## 2. Problem

**Goal.** Who needs what, and what it is worth to them. Two or three
plain sentences.

**Context.** What happens today and why it hurts, with an example.
Explain any word a new developer would not know.

**Scope.**

- In: what this record decides.
- Not in: what it leaves out, and where that is decided.

**Acceptance criteria.**

- What a person can see or do when it is done — each one checkable.

Then, only if the decision needs it: what the code did before.

## 3. Details

The decision as it stands now, in the present tense, under plain topic
headings: the rules and their reasons, the names a reader will search for
(settings, ports, events, files), how it is tested in one line, what is
not built, and last the points still open for the owner.

## 4. Options weighed

A list. For each option: what it is, dropped or chosen, and why, in one
to three short sentences. A number only where it explains the choice.
```

Rules for every record:

- These four sections and no other `##` heading.
- The Problem is written in plain words, short sentences, for a reader
  who is new to the project: the goal, the context, the scope, the
  acceptance criteria. It says who needs a thing and why — never who
  asked for it or in which words.
- No dates, and no "amended", "built on", "it was … before": change the
  text to say what is true now.
- Say a thing once, in the place where a reader looks for it. Point to
  another record instead of repeating it.
- No code that repeats the source: name the file. A code block only where
  the shape itself is the decision, such as what a page's author writes.
- Leave out what only the code or a test needs: `data-*` names, test ids,
  helper functions, names of stories and scenarios. Lists of e2e steps and
  of what the demo's pages show live in `CLAUDE.md`.
- An option says why it was dropped, not when it was built or who
  declined it.
- Keep a topic heading's words when you can — other files cite records by
  them (`ADR-0007 "The column menu"`).
- Short sentences, one thought each, in common words. Explain a word of this
  project where it first appears.
- No capitals for emphasis. Bold only for a term where it is defined, for the
  labels of the Problem, and for the first words of a list item or paragraph
  that name what it is about.
- A table only when its cells are a few words; one column may be longer.
  Otherwise a list: records are read on phones.
- Before you finish, read the record as a stranger and take out every
  sentence nobody would miss. A decision, its reason and its limits stay.

Add the record's line to the table above, and to the list of documents in
CLAUDE.md.

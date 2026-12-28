# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one salesperson on a team, running on their own computer. The user needs to review follow-ups, manage contacts and interactions, and track the pipeline and forecast revenue; these three daily workflows are equally important. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and expected close date, plus an actual close date once won or lost. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and archive on each row. That's how we add a new deal, a new lead or a new customer. Archiving asks first and explains its effect, including that linked records and unfinished follow-ups remain active. Archived records are hidden from active lists, remain available in an archived view, and can be restored. Archiving a record does not archive or delete its linked records; those links remain intact and the archived record remains readable through them. New records cannot be linked to archived records. Archiving is separate from a contact's lead, qualified or customer status and a deal's pipeline stage. Archived deals are excluded from operational pipeline figures, but archived won deals still contribute to monthly won counts and revenue by their actual close date. Archived activities do not appear in recent activity or follow-up tasks.

An archived contact or deal is read-only, but its existing activities can still be edited, completed, archived, and restored independently. Unfinished active follow-ups remain on the dashboard even when their contact or deal is archived; creating a new activity on that archived record requires restoring it first. Restoring any record preserves its business state and links, including links to records that remain archived. A restored deal keeps its stage, probability, and close dates, creates no stage-change event, and returns at the end of its stage's pipeline column.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it is marked done with a Done action. Activities can be edited and archived too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, a required organization, and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads. The organization is fixed after creation. If a person moves to another organization, create a new contact there and keep the old contact and its history.
- **Deal**: a potential sale. Name, a required organization and main contact, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, an expected close date and, when closed, an actual close date. The organization is fixed after creation. The main contact can change, but must belong to the deal's organization. Each stage has a usual probability of close, and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. Moving a deal to Won or Lost sets its actual close date to that day; moving it back to an open stage clears the actual close date. Won and Lost deals are excluded from open-pipeline totals and expected revenue. Monthly won revenue uses the actual close date.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

## Affected users and systems

- One salesperson on a team, using Accountable on their own computer every day. Other team members join later. The MVP should remain usable with hundreds of organizations, contacts and deals.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before. Archiving retains the record and its links; the reset command is the only way to discard the working dataset.
- One documented command resets the data to the sample data, to start again from scratch.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited, archived and restored, and every change is still there after a refresh and after a restart. Archiving asks first and explains that linked records and unfinished follow-ups remain active. Restoring preserves business state and links even to archived records; restored deals return at the end of their unchanged stage without creating a stage-change event. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. Contacts require an organization that remains fixed after creation; deals require a fixed organization and a main contact belonging to it.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. Activities can be edited, archived and restored, including when their contact or deal is archived. Follow-ups show on the dashboard as upcoming or overdue until they're marked done or the activity itself is archived; archiving the parent alone does not remove them.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up. Entering Won or Lost sets the actual close date; reopening clears it. Closed and archived deals are excluded from open-pipeline totals. Monthly won counts and revenue use actual close month and include archived won deals, so archiving or restoring a won deal does not change those historical figures.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.

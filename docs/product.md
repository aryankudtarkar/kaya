# Kaya AI

An AI-native debt collection operating system for Indian banks and NBFCs, inspired by [Audun](https://www.ycombinator.com/companies/audun).

**AI proposes. Humans approve. The system enforces. Everything is recorded.**

This is the target product specification. See the [release guide](release.md) for implementation status.

## 1. Product experience

Replace spreadsheet allocation, fragmented interaction records and manual compliance reporting with a responsive web workspace for desktop, tablet and mobile. Field agents use the same website. A persistent copilot understands the current view and the signed-in user's scope.

| Workspace | Purpose |
|---|---|
| Overview | Portfolio health, recovery performance and urgent actions |
| Cases | Central loan workspace |
| My queue | Prioritised daily workload |
| Allocation | Distribution and reassignment |
| Promises | Commitments and follow-ups |
| Payments | Links, transactions and reconciliation |
| Disputes | Disputes, hardship and collection holds |
| Approvals | AI proposals and managerial decisions |
| Analytics | Trends, comparisons and team performance |
| Audit trail | Searchable action history |
| Administration | Users, roles, permissions and lender policies |
| Kaya AI | Conversational intelligence and action proposals |

## 2. One overdue loan, one case, one timeline

Accept CSV and API feeds. Validate, flag missing fields, deduplicate by lender ID plus loan number and summarise each import. Retain history on subsequent updates. Show masked borrower data, loan details, outstanding and overdue balances, days past due (DPD), classification, score explanation, owner, manager, interactions, promises, payment links, verified transactions, holds, proposals, approvals and history together. Each authorised operator should understand what happened, what is owed and what comes next.

## 3. Prioritisation

Use deterministic calculations and lender-validated factor bands.

| Factor | Points |
|---|---:|
| DPD | 30 |
| Past payment delays | 20 |
| CIBIL | 15 |
| Outstanding ratio | 15 |
| Broken promises | 15 |
| Account age | 5 |

Score = 100 × earned points / available maximum. Flag and exclude missing inputs. Never infer a missing value. Route missing CIBIL or two or more missing factors to a manager. With no available factors, leave unscored. Recommend digital below 35, call from 35 through 64 and field from 65. Allow reasoned managerial overrides, individual and bulk allocation and workload balancing.

Track classification separately. Standard term loan defaults are SMA-0 through 30 DPD, SMA-1 from 31–60, SMA-2 from 61–90 and NPA above 90. Require verified clearance of all applicable arrears across linked facilities before upgrading an NPA. Validate product-specific rules with each lender.

## 4. Role workspaces

- Field agents see masked assigned cases, log visits manually with date, result and notes, record promises, start payment links, flag hardship or disputes and see follow-ups.
- Telecallers see their masked queue, check contact eligibility, log calls and notes, schedule callbacks, record promises and initiate payment links.
- Managers allocate, reassign, monitor teams, handle disputes and escalations, review missing data, approve actions and record justified overrides.
- Executives compare portfolios, branches and teams, inspect compliance and audit reports, manage users and define custom roles including L1 and L2 managers.

Enforce deny-by-default access server-side. Isolate lenders, restrict rows and fields, and prohibit delegating any permission or scope the grantor lacks.

## 5. Kaya AI

Support typed and dictated English, Hindi and Marathi. Answer case and portfolio questions using authorised tools only. Explain scores, compare branches visually, identify repeat promise breaks, draft eligible reminders and propose workload-balanced allocations. Compute all numbers through deterministic tools. Treat borrower text as untrusted data. Replace PII with placeholders before inference. Protect voice separately because raw audio can contain personal information. Keep core operations functional without the model.

### Action snippets

Expose each permitted operational action through the same services as the website. Convert a multi-action request into a structured card. For example, a manager could ask to distribute Pune field cases, escalate repeat promise breakers and flag missing CIBIL. Show exact actions, targets, changes, reasons, unique affected count, exclusions and checks. Indicate that no changes have been applied. Support expansion, editing, removal, rejection and explicit approval. Route decisions requiring higher authority to the appropriate queue.

Recheck identity, permissions, scope, versions, policy and eligibility at execution. Prevent duplicate execution. Record proposal, approver, per-action results, failures and skips. A modified plan needs a new preview. Never let the model mark loans paid, edit audit entries, elevate permissions, bypass contact rules or access the database directly.

## 6. Promises

Track amount, due date, originating interaction and agent. States are open, pending confirmation, partly kept, kept and broken. Reconcile against verified payments, allow grace through the next working day using the lender holiday calendar, escalate the second break and notify the relevant team.

## 7. Contact and evidence

Use a central policy engine across UI, API, cron and copilot. Default to 8 am–7 pm IST. Permit documented exceptions only where lawful. Block collection contact on active disputes and hardship holds. Include grievance redressal officer (GRO) details on every message. Enforce one nudge per day, three per week and two calls per day across agents and reassignments. Record decisions and justified overrides in a protected append-only history.

Review [RBI recovery agent guidance](https://www.rbi.org.in/Scripts/FS_Notification.aspx?Id=12378) and current product-specific obligations with lender counsel. Internal permissions cannot override binding restrictions. The product caps are design choices. Validate compliance before production.

## 8. Payments

An authorised agent initiates a Razorpay test link. Check eligibility before communication. Verify signed webhooks, reconcile each transaction once, update balances and promises from trusted evidence and log the sequence. The copilot can propose link creation only.

## 9. Intelligence

Surface outstanding and overdue balances, recoveries by period, efficiency, bucket distribution and roll rates, promise fulfilment, agent productivity, channel performance, dispute ageing and prevented actions. Link alerts for approaching NPA, expired grace and deteriorating recovery to underlying records and reviewable proposals.

## 10. Architecture

React, TypeScript and Tailwind CSS on Cloudflare Pages. Cloudflare Workers for APIs and scheduled tasks. Supabase Mumbai for PostgreSQL, row-level security, authentication and storage. Groq openai/gpt-oss-120b with qwen/qwen3.8-27b fallback and whisper-large-v3-turbo for speech. Razorpay test mode. Validate model availability, retention and cross-border processing before connecting lender data. Mumbai database hosting alone does not constrain inference location.

## 11. Delivery

1. Design system, database, authentication, lender isolation, RBAC and audit.
2. CSV/API, scoring, classification, allocation and timelines.
3. Queues, calls, visits, promises, disputes and contact enforcement.
4. Razorpay test links, verified webhooks and reconciliation.
5. Multilingual chat, voice, charts, tools and action snippets.
6. Analytics, alerts and compliance reporting.
7. Security, concurrency and permission testing, lender review and deployment.

Use synthetic Indian loan data and separate demo identities for each role. Test a 10,000-account import, prioritisation, distribution, recovery and evidence retrieval before pilot rollout.

## Product references

The [Audun showcase](https://audun.co/assets/product-demo/hero-app-en.html?segment=b2c) and [launch film](https://drive.google.com/file/d/1X9mVp2ZyJMUhCcHN6NadzMNLV5S63Wpv/view) informed the path from a portfolio question to an individual case, supporting evidence and a proposed action. Kaya keeps the decision with an authorised person. The [interface standard](design.md) describes how to present that decision.

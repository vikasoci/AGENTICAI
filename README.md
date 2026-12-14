# PulseOps

A browser-based SRE incident simulator built with Codex. Watch specialist agents respond to simulated outages, intervene manually, and inspect the recovery evidence for each alert.

![PulseOps dashboard with three active incidents](docs/dashboard.png)

## Run locally

Use Node.js 24.2 or newer. No package installation, cloud account, database, or API key is required.

```sh
node server.mjs
```

Open [PulseOps](http://127.0.0.1:8093/) in a browser. Stop the server with Ctrl+C. Use the HTTP address so the browser can load JavaScript modules.

Run the test suite with `node --test engine.test.mjs`.

## Two-minute walkthrough

1. Start on **Overview**. Use the circular reset button if this browser has previous history. The demo starts with six completed incidents and three active ones. Click **Details** on the packet loss alert to watch the network agent reroute traffic and verify the new reading.
2. Switch **Database agent** to **Manual**. Choose **Inject alert**, select an available database incident, check **Fail the first recovery check**, then inject it. The scenario picker freezes the clock while you choose.
3. Click **Run**. Follow the timeline through diagnosis, remediation, and verification. After 27 simulation seconds, the metric is still above its threshold and the alert escalates.
4. Click **Retry**. This time the simulated resource recovers. Inspect the final reading and open **Activity log** to review the sequence. Switch the database agent back to **Auto**.

## How the simulation works

| Agent | Alert | Simulated action |
| --- | --- | --- |
| Database | Pool exhaustion | Release idle connections |
| Database | Replication lag | Increase replication workers |
| Middleware | High API latency | Scale worker replicas |
| Middleware | Elevated error rate | Roll back the release |
| Network | Packet loss | Switch to the standby link |
| Network | Slow DNS | Refresh the resolver cache |

The scheduler attempts a random available scenario every 13 simulated seconds. It prevents duplicates while an incident is active. Agents monitor the queue each tick. Auto mode claims open incidents after six seconds. Manual mode waits for an operator. Disabling auto leaves in-progress work running. Escalated incidents always require a manual retry.

The agents use deterministic rules and simulated readings. They have no infrastructure access, language model, or document retrieval in this release. The same workflow runs independently for each incident. A reading at or below the scenario threshold is required for resolution.

Active and critical counts include unresolved incidents. Resolved count and mean resolution time cover all completions since reset, including the seeded demo. Resolution time includes manual waiting. The graphs sample every three simulation seconds for up to two minutes. The log retains the newest 100 incidents plus any older unresolved incidents.

Use one browser tab. State is saved in local storage when available and stays on that browser. Closing the page stops processing. Background tab throttling may slow the simulation. Reset replaces the saved session with the initial demo.

## Publish on GitHub Pages

Create an empty GitHub repository. From this project's Git checkout, replace OWNER and REPO with your own values and run

```sh
git remote add origin https://github.com/OWNER/REPO.git
git push -u origin main
```

In the repository's **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, and save. The app uses relative paths and needs no build step. Open the published link shown by GitHub and try injecting an alert. Share the repository URL for source review and the Pages URL for the live demo.

## Extend the project

- **engine.mjs** contains the scenario catalog, scheduler, policy, simulated actions, verification, and metrics. Add a scenario alongside the existing entries. Its array positions are documented above the catalog. Append new entries to preserve saved scenario indexes.
- **app.mjs** renders views, controls the clock, and persists state. **index.html** and **style.css** define the layout. **server.mjs** serves only the application files for local development.
- **engine.test.mjs** exercises every scenario and tests manual runs, retries, timing, and retention.

### Next milestone — runbook retrieval

Start with a small collection of fictional Markdown runbooks tagged by agent domain and alert type. Give each a stable ID, version, diagnostic steps, approved action, and recovery threshold. Index sections with their source metadata. Use the incident title, resource, and metric to retrieve relevant sections.

The current synchronous `plan(scenario)` returns an action label. To integrate RAG, introduce a pending lookup state, request a recommendation from a separate backend, and record the source section and recommendation in the timeline. Keep provider keys and private documents off the static site. Map approved action IDs to simulated functions, and escalate missing or conflicting evidence. Test retrieval quality and failed lookups separately from recovery checks.

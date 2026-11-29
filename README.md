# Ribbon roadmap: internal tool to white-label SaaS

A static page that shows seven streams of work over 36 months. Each stream is split into blocks, and the thickness of a block shows its relative effort. A second chart stacks the effort of all streams by month. The streams and blocks come from the staged path in the research report on moving an internal enterprise tool to a white-label SaaS offering.

The months and effort levels are draft assumptions. The research found no data on how long or how costly these steps are.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `styles.css` | Styles, including light and dark colour sets |
| `data.js` | Streams, blocks, effort and milestones |
| `app.js` | Chart drawing, tooltips, table view and logic checks |
| `vercel.json` | Vercel settings (clean URLs and one security header) |

There is no build step and no dependency.

## Change the data

Edit `data.js`. Time is in months from the decision to commercialise the tool (month 0). Effort is a relative scale from 1 to 5.

Each block has:

- `stream`: the stream it belongs to
- `start` and `end`: months on the time axis
- `effort`: 1 to 5
- `after`: ids of blocks that must end before this one starts
- `short`: the label drawn on the chart
- `name`, `note` and `basis`: shown in the tooltip and table view

Each milestone has a `month`, a list of blocks it `needs` (they must end by the milestone) and a list it `releases` (they must start at or after it).

The page checks these rules when it loads and whenever a value changes. Failures appear in the logic checks panel and are highlighted in the table view.

In the table view you can try new start, end and effort values and see the charts change. Those edits are not saved. Copy the values you want from the JSON box into `data.js`.

## Run locally

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Host on GitHub and deploy on Vercel

1. Create a GitHub repository and push this folder to it.
2. In Vercel, choose Add New Project and import the repository.
3. Set the framework preset to Other. Leave the build command and install command empty, and set the output directory to `.` (the repository root).
4. Deploy. Each push to the main branch then deploys again.

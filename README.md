# Scaling SaaS: readiness and capability roadmap

A static page that shows ten streams of work over 36 months. Each stream is split into blocks, and the thickness of a block shows its relative effort. A second chart shows the total effort of all active blocks in each month. The page covers the work of moving an internal enterprise tool to SaaS that clients can brand as their own.

The months and effort levels are draft assumptions. The research found no data on how long or how costly these steps are.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `tokens.css` | Design tokens from the design system "Design system - default", with light and dark values |
| `bundle.css` | Design system components (`pd-` classes), copied unchanged |
| `styles.css` | Page layout and chart styles, using tokens only |
| `data.js` | Streams, blocks, effort, lenses and milestones |
| `report.md` | The research report shown in the Report tab |
| `build_report.py` | Converts `report.md` to HTML and writes it into `index.html`. Run `python3 build_report.py` after editing the report (needs the `markdown` package) |
| `app.js` | Chart drawing, tooltips, detail layers, the Edit inputs view and logic checks |
| `vercel.json` | Vercel settings (clean URLs and one security header) |

There is no build step and no dependency.

## Change the data

Edit `data.js`. Time is in months from the decision to commercialise the tool (month 0). Effort is a relative scale from 1 to 5.

Each block has:

- `stream`: the stream it belongs to
- `start` and `end`: months on the time axis
- `effort`: 1 to 5
- `after`: ids of blocks that must end before this one starts
- `hidden`: optional. `true` leaves the block off the chart and out of the checks
- `name` and `note`: shown in the tooltip, the detail layers and the Edit inputs view

Each milestone has a `month`, a list of blocks it `needs` (they must end by the milestone) and a list it `releases` (they must start at or after it).

The page checks these rules when it loads and whenever a value changes. The result shows in the checks indicator at the top right. Select it to see any failures, which are also highlighted in the Edit inputs view.

## Using the chart

The chart has no text on the blocks. Select a block, a milestone, a stream name or a month column to open its details in a modal layer. Rows inside a modal open another layer on top, and Back returns to the previous one. Escape closes the top layer.

In the Edit inputs view you can try new start, end and effort values and see the charts change. Untick a block, or a whole stream, to take it off the chart. The time axis, the lanes and the effort chart adjust to what is shown. Streams can be collapsed or expanded, and Expand all and Collapse all apply to every stream and the milestones. Those edits are not saved. Copy the values you want from the JSON box into `data.js`. Reset to original values is in the same view. The colour theme (auto, light or dark) is the icon at the top right of the page.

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

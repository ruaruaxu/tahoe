# When to leave Berkeley for Tahoe

Pick a resort and see when the pass is clear, which roads are closed or need chains, and how much new snow is forecast.

- Snow, gusts and storm warnings come from the National Weather Service forecast grid, mostly in six-hour steps. A solid line means no snow is forecast at the pass when you would reach it, dots mean snow, and no line means a storm warning.
- Closures and chain controls come from Caltrans Districts 3 and 10.
- Drive times come from OpenStreetMap roads (Valhalla) and leave out traffic, stops and chain control.

The page reads both sources in the browser each time it opens, so it needs no server and no build step.

```bash
python -m http.server 8000
```

© Wenrui Xu

# When to leave Berkeley for Tahoe

Pick a resort and see when the pass is clear, which roads are closed or need chains, and how much new snow is forecast.

- The box is your drive, from Berkeley to the resort. Behind it, a solid line means no chains are expected on the mountain, dots mean chains are likely, and no line means a storm warning.
- Chains are likely at a place on the road if half an inch of snow or more is forecast there in the six hours before you pass. This is an estimate, checked against one storm so far. Snow, gusts and warnings come from the National Weather Service forecast grid, mostly in six-hour steps.
- Closures and chain controls come from Caltrans Districts 3 and 10.
- Drive times come from OpenStreetMap roads (Valhalla) and leave out traffic, stops and chain control.

The page reads both sources in the browser each time it opens, so it needs no server and no build step.

```bash
python -m http.server 8000
```

© 2026 [Wenrui Xu](https://wenruixu.com). Design and code under [CC BY-NC 4.0](LICENSE): borrow from them for noncommercial use, and say where they come from.

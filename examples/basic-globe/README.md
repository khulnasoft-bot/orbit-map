# Basic Globe Example

After building the workspace, create a Vite application and install `@orbit-map/renderer-three`. The minimal integration is:

```ts
import { createThreeMap } from '@orbit-map/renderer-three';
const map = await createThreeMap({ container: document.querySelector('#map')! });
// Dispose when the containing view is removed:
await map.destroy();
```

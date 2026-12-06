# Bookstore walk-through

A walkable 3D bookstore in the browser (three.js), laid out after two large Bangkok bookstores in one mall: a manga & comics hall, a books hall with stationery and art supplies,
a coffee bar and an event space, a third wide-aisle book hall, a light-oak store with niche shelving, a glass mezzanine and a leaf-print ceiling,
plus a mall corridor with a patterned marble floor and six more shops (toys, stationery, character goods, gifts, home goods, a café), a food court and restrooms.

- WASD + mouse to walk, Shift to run, Space to jump, M for the map (friends and starred products show on it)
- C: sit on any chair or bench, climb the rolling ladder at the double-height walls, order at a food stall or the café (play money, real dish photos from Wikimedia Commons), eat at the table. Stairs lead up to the glass mezzanine.
- Q: carry the book you picked up (walk to a seat and read). K: star a product; stars show over the shelf, on the map and in a list.
- Music: 12 calm music-box pieces played live in the browser (A = 432 Hz tuning, soft binaural pad), 5 per bookstore and 2 for the mall; N turns it off.
- Phones and tablets: touch controls, Roblox style. Thumbstick under the left thumb (push all the way to run), drag on the right to look, tap a book to pick it up, round buttons for jump and pick up / put back. Phones load half-size shelf textures.
- Click any book or product to pick it up; move the mouse to turn it; ← → for its other photos (back cover / other angles, where the store has them); R for a sample (Google Books preview, only where the publisher allows one)
- About 49,500 real items: 32,168 from the public online catalogue of Books Kinokuniya Thailand and 17,354 more from Asia Books (titles already in the first catalogue left out). Pick one up and press B to open its page in that store. Covers and product images belong to their publishers and brand owners. Not affiliated with either store.
- Everyone who opens the site walks the same store (up to 20 per room, then the next room): figures with name tags, the book each one holds, who is sitting and eating, their starred products (peer-to-peer WebRTC via Trystero, no server).
- Every title has one place on the shelves; series stand together in volume order; when a zone has more shelf than titles, a title gets a few copies side by side.
- Room modelled in Blender with Poly Haven CC0 assets. The first version is at /v1/.
- The west wing extends all three existing game floors by approximately 307 m² each. The game still starts on level 3. The real Kinokuniya is on centralwOrld level 6. The new fixtures, concourse, lit ceiling bands and storefronts use the real mall and bookshop as references at the game's current scale.
- Level 3's player market is beside the book hall on the west escalator side. Follow 🛍 through the west portal. Four physical bays have 12 display positions. Players can list up to 12 items each, publish and close their shop, set prices, or respond to offers. The market panel lists every open shop in the same online room. If a purchase is awaiting confirmation, retry when the seller is back online.
- The west wing also contains a lifestyle gallery on level 2 and an event lounge on level 1. These are walkable interiors for future leases or events. The shared footprint, floor heights, entrances and bay positions are in `west-wing.json`. The original hall coordinates and escalator positions provide the connection points.
- The west wing is the on-demand loading pilot. It loads when a visitor approaches it or selects the player market. The base hall stays available if the wing fails to load, and the market button retries the request. The wing keeps its own light grid. `west-wing.json` also holds the market arrival point and the waypoints that lead around the escalator.
- Edit the wing in `showcase.blend` and export it to `showcase.glb`. To regenerate the wing from its procedural source, run `blender -b --python build_showcase.py`.
- References: [centralwOrld fact sheet](https://cpn.listedcompany.com/misc/CentralWorldFactSheet.pdf), [A49 Central World Plaza](https://www.a49.co.th/Projects/view/223), and [Light Collab's Kinokuniya project](https://lightcollab.com/projects/kinokuniya-central-world-bangkok-example).

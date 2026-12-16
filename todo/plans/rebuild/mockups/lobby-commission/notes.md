# Empty hotel lobbies for the commission picture

16 December 2026. Three invented rooms with a blank wall, each by evening and by day. A real photograph of Adrian's work gets placed on the wall afterwards. These rooms do not exist: never present them as an installed commission.

**Made with** Codex CLI 0.177.4 and its built-in image tool, on the ChatGPT plan, no API key. All files are 1536 x 1024, the size the tool returned, saved as JPG at quality 95 and not enlarged. The day picture is an edit of the evening one.

Boxes are pixels: left, top, right, bottom. "Wall" is the whole feature wall, including the parts behind furniture and plants. "Clear" is the largest central area with nothing in front of it. The same boxes serve day and evening: the wall edges that could be measured agree within 3 px.

| Picture | Wall box | Wall size, estimated | Clear box | Clear size | Scale used |
|---|---|---|---|---|---|
| `lobby-1-day.jpg`, `lobby-1-evening.jpg` | 146, 72, 1477, 897 | 8.8 m wide, 5.4 m high | 356, 90, 1070, 785 | 4.7 x 4.6 m | 152 px per metre, from the doorway at 2.4 m |
| `lobby-2-day.jpg`, `lobby-2-evening.jpg` | 158, 60, 1459, 899 | 9.4 m wide, 6.0 m high | 290, 80, 1125, 838 | 6.0 x 5.5 m | 139 px per metre, from the bench at 3.5 m long |
| `lobby-3-day.jpg`, `lobby-3-evening.jpg` | 146, 44, 1391, 773 | 9.0 m wide, 5.2 m high | 375, 60, 1150, 655 | 5.6 x 4.3 m | 139 px per metre, from the door at 2.4 m, corrected back to the wall |

The metres are estimates read from furniture, and generated furniture is not exactly to scale:

- **Lobby 1.** The desk comes out only about 0.75 m high on this scale, so it reads as a low counter. Above y = 520 the wall is clear from x = 356 to 1470, so a wider piece fits if it hangs high.
- **Lobby 2.** The bench height suggests a larger room, up to 7.3 m high. The curtain covers the true left end of the wall, so the left edge is where the curtain stops at the floor. Second version: the first room was only about 3.3 m high and was dropped.
- **Lobby 3.** The desk stands in front of the wall, off centre to the right, so a piece centred over the wall is not centred over the desk. The stone top overhangs the desk oddly at the right end.

**Evening light.** The wall lights leave bright pools along the top, down to about y = 260 in lobbies 1 and 2 and y = 180 in lobby 3. A piece reaching into them needs the same pools of light on it and a shadow falling downward. By day the light comes from the left.

**Least like AI, by eye:** lobby 1 and lobby 3. Lobby 2 is smoother and its evening is quite orange.

## Centred rooms, made after Adrian's note: use lobby 5

Adrian, 16 December 2026: "my work is so big and centered, but the desk is not centered, it actually doesn't feel like the right picture." Lobby 4 and lobby 5 were drawn over a measured plan so the wall, desk and middle ceiling light share one centre line. Lobbies 1 to 3 stay here for reference only.

| Picture | Hang the piece centred on | Desk centre, wall centre | Wall box | Wall size, estimated | Clear box | Clear size |
|---|---|---|---|---|---|---|
| `lobby-5-day.jpg`, `lobby-5-evening.jpg` | x = 767 | 766, 767 | 140, 46, 1394, 828 | 9.0 m wide, 5.6 m high | 300, 60, 1236, 690 | 6.7 x 4.5 m |
| `lobby-4-day.jpg`, `lobby-4-evening.jpg` | x = 766 | 766, 766 | 146, 49, 1385, 821 | 8.9 m wide, 5.6 m high | 300, 60, 1236, 690 | 6.7 x 4.5 m |

Scale: 139 px per metre at the wall, from a desk 1.05 m high standing just in front of it. These are estimates.

- **Lobby 5** is the one to use: a hotel interior with an upper gallery, armchairs in front and old teak. A round piece up to about 4.3 m across (600 px) fits between the ceiling and the desk, centred near y = 375.
- **Lobby 4** is plainer, with open garden sides. The two pot plants are different species.
- The evening light pools reach down to about y = 200. They are symmetrical, with the middle one directly above the piece, so the piece needs that light on its upper part and a shadow falling straight down. By day the light comes from the left.

# Rally Room data exchange

Studio stores match details, video, and plays in IndexedDB on the current browser profile. The replay at the main site still uses the bundled anonymous match. There is no remote upload endpoint. Keep the original files. Browser data can be cleared or evicted.

## One-person workflow

1. Create a match under **Studio → Matches**. Add videos in batches by set. Keep each clip's filename unique within a set.
2. Supply the original clips separately in your own analysis conversation. The optional review list provides filenames, times, and focus notes. It does not contain footage.
3. Request a UTF-8 JSON tracking file in the format below. Keep each clip's original name and set number. Include only positions or paths supported by the footage or identified as estimates. Skip a rally when tracking is too uncertain to model usefully.
4. In the match, select **Import 3D**. Studio matches on set number and exact filename. A missing match creates a 3D-only clip. Open **3D**, switch to **Board** to make a coaching version, and save it separately in Playbook.
5. To send a coach the tracked match, choose **Export 3D only**. The recipient creates a match, then chooses **Import 3D**. Use **Share play** for a single anonymous coaching animation. Anyone with its link can read and forward the play. Links include key positions and arrows. For custom clips they omit the original tracks between steps.
6. **Export data** under Matches is a personal backup. It includes private notes, roster, and clip names. Keep it private. Reattach original videos after restoring on a different device.

## Tracking file version 1

Use an object with `format` equal to `rally-room-tracks-1` and a `rallies` array. Each rally follows the same frame and coordinate conventions as match.json, with the additional fields below. The built-in match uses a separate clip-specific mapping in training.js. Reorder both track columns and event player indices into starting-position order for imports.

| Field | Meaning |
| --- | --- |
| name | Original filename including extension, up to 180 characters |
| set | Integer 1–99 |
| d | Positive clip duration in seconds, up to 110 |
| tracks | Samples at frames 0, 5, 10, etc. at 30000/1001 frames per second. Each sample has exactly 12 arrays of [x, z, detected]. Use 1 for nearby detection or 0 for a filled gap. |
| ev | Chronological array of 1–45 events. Include a final estimated endpoint where available. |
| ev[].f | Frame number on the above timebase. Convert the source timestamps first. |
| ev[].p | Zero-based player index or -1 for an unowned endpoint |
| ev[].q | Estimated ball center [x, y, z] in meters, y upward from the floor |
| ev[].aim | Facing vector [dx, dz] in the horizontal plane. Optional for p = -1. |
| ev[].k | One character. S serve, U underhand serve, P pass, D dig, H set, T attack, B block, f floor, x endpoint. |

The origin is the floor beneath the center of the net. Our half runs from x = 0 to +9 m, toward the right of the board. The opponents use negative x. The near sideline is z = +4.5 m. The far sideline is z = -4.5 m. The net height for this viewer is 2.24 m. Use positions LF, MF, RF, LB, MB, RB for our first six players, then the same order for the opponents. Positions are starting labels. Keep identity consistent for the entire rally.

The viewer interpolates the samples and estimates flight between contacts. It does not verify that a reconstruction is physically possible. Review estimates with the coach. Separate uncertain calls, inferred contacts, and hypothetical instruction from observations.

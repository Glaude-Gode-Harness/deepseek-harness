# Video Reviewer

The **Video Reviewer** is a native AI OS Desktop app and callable plugin for recording a UI review, keeping the recording, and saving the findings with the moments that prove them. It works for code review in the shell/composer view, browser review, and desktop/UI review.

## Why this exists

A traditional owner review asks the owner to explain a problem in prose after the fact. That loses the context the agent needs: which screen, which click, which line, and when. The agent then has to guess what the owner meant, ask follow-up questions, or reason from memory. There is no continuous source of truth shared between the human review and the agent's work.

With desktop agent review, the recording and findings are captured together:

- The owner or agent can start a recording, drive the actual UI or review surface, and stop it.
- Findings are saved with the recording file, the review surface (code/shell-composer, browser, or desktop), a verdict, and optional timed findings (`seconds | note`).
- The Watchdog review ledger keeps that review as a durable source of truth.
- An agent can later inspect the recording, the frames around the reported timestamps, and the saved findings instead of reconstructing the problem from a chat description.

This removes the human-to-agent explanation gap and gives the agent a clearer job: verify the recorded issue at the recorded time, fix it, and use the same review record as the continuing source of truth. The saved review is the record; the video and frames are the evidence.

## What is in the box

| Piece | Purpose |
| --- | --- |
| **Video Reviewer** desktop app | Record the desktop or a titled window, play recordings, request a contact sheet + frames, and save review findings. |
| **`video_reviewer` agent tool** | The same operations callable by an agent in a DSH session. |
| **Owner API** | `GET/HEAD/POST /api/aios-video-reviewer` for the app and tool. |
| **Media route** | `GET/HEAD /aios-video-reviewer/media?file=<relative path>` with byte-range support for MP4 playback. |
| **Watchdog → Reviews** | Lists saved reviews from the ledger, with verdict, surface, reviewer, recording file, findings and timed findings. |

Recordings live under `artifacts/video-reviewer/` in the plugin folder. Review frames live under `artifacts/video-reviewer/reviews/<recording-id>/`. The review ledger is the DSH storage domain `aios_video_reviews`.

## Recording

The Host runs FFmpeg with Windows `gdigrab`:

```text
ffmpeg -f gdigrab -framerate 8 -t 20 -i desktop -c:v libx264 -preset veryfast -pix_fmt yuv420p -movflags +faststart artifacts/video-reviewer/<id>.mp4
```

- `durationSeconds` is 1–300 (default 20).
- `fps` is 1–30 (default 8).
- `windowTitle` records only the window with that exact title at the moment `start` is called; leaving it empty records the desktop. The DSH window title changes with the open chat session, so a title copied earlier may not match. In live testing, gdigrab resolved the ASCII title `DeepSeek Harness` but did not resolve the title containing an em dash (`Integrating AI OS Desktop into Deepseek Shell — DeepSeek Harness`), returning `Error opening input file ... I/O error`. Prefer full-desktop capture or a stable ASCII-only window title.
- `stop` sends `q` to FFmpeg's stdin so the MP4 is finalized.
- Each recording gets an id omitting `.mp4` from its file name, e.g. `ui-review-2026-12-28T20-15-00-000Z`.
- When FFmpeg exits, the Host runs `ffmpeg -vf blackdetect=d=0.2:pix_th=0.10` over the MP4. If at least 90% of the video is black, the recording is kept but flagged with a `warning` in `status.current`, `list`, and a sidecar `artifacts/video-reviewer/<id>.json`; the app shows the warning and the recording should not be treated as usable evidence.

The default is full-desktop capture so the same review can include the DSH shell, composer, browser, or terminal. Use `windowTitle` when the review should be scoped to one window.

`gdigrab` records what is displayable on the active desktop. A window that is covered by another window, minimized, on a locked desktop, or otherwise not displayable can yield a valid but black MP4. In live verification, recording the DSH window by title while the foreground window was Chrome produced a real H.264 MP4 whose frames were black; the black-capture check flags this. For a reliable visual review, keep the target window visible and in front and prefer full-desktop capture (leave `windowTitle` empty) when unsure.

## Review frames

`review` runs `ffprobe` for duration/size, then FFmpeg creates:

- `reviews/<id>/contact.png` — a 4×3 contact sheet at approximately 12 evenly spaced moments.
- `reviews/<id>/frame-NN.png` — individual 960px-wide frames.
- The returned `atSeconds` values are approximate intervals: `frameIndex × ceil(duration / 12)`.

An owner or agent can open those images and inspect the recording visually without decoding an MP4 into the conversation.

## Review record

Saving a review stores:

```json
{
  "id": "vr-...",
  "recordingId": "ui-review-...",
  "recordingFile": "ui-review-....mp4",
  "title": "Trajectory tab clips the right-aligned counts",
  "surface": "browser",
  "findings": "At 00:12 the counts wrap under the tabs; at 00:19 expanded step rows lose their summary.",
  "timings": [
    { "atSeconds": 12, "note": "counts wrap under the tabs" },
    { "atSeconds": 19, "note": "expanded step row loses its summary" }
  ],
  "verdict": "changes",
  "reviewer": "owner",
  "createdAt": "2026-12-28T20:20:00.000Z",
  "updatedAt": "2026-12-28T20:20:00.000Z"
}
```

`surface` is one of `code` (shell/composer code review), `browser`, or `desktop`. `verdict` is `pass`, `changes`, or `blocked`. Findings are required; timings are optional, up to 100 entries, each with a non-negative `atSeconds` and a note of at most 1000 characters. The app accepts timed findings as one line per finding in the form `seconds | note`.

`reviewer` is `owner` or `desktop-agent`: reviews saved or edited through the owner app/API default to `owner`, and reviews saved or edited through the `video_reviewer` agent tool are recorded as `desktop-agent`. A record that predates the field validates as `owner`. Editing a review can change its title, surface, findings, timings and verdict, but never its `id`, `recordingId`, `recordingFile` or `createdAt`; the Host sets `updatedAt`. Updates are optimistic — the caller passes `expectedRevision` and a stale revision returns `409` with "The review ledger changed since it was loaded; refresh and retry."

The ledger keeps the recording file name and the findings. The video bytes stay in the recording file; the review record and the recording together are the source of truth. Watchdog's **Reviews** section reads the same ledger and can reopen the Video Reviewer app.

## Edit and delete

In the Video Reviewer app, each saved review card shows a reviewer pill and an action row: **Open recording**, **Edit review**, and **Delete review**. **Edit review** loads the record into the form (primary button becomes **Save changes**, with **Cancel edit**), and saving posts `update_review`. **Delete review** shows the note "Delete this review record? The recording file is kept." with **Confirm delete** and **Cancel**; confirming posts `delete_review` with the current ledger revision. Deleting removes only the ledger record — the MP4 on disk and its sidecar are kept, so a recording can still be reviewed or linked into a new review. A stale revision surfaces the conflict message and nothing is deleted.

## Agent tool

The Host registers `video_reviewer` for new agent sessions:

| Action | Arguments | Result |
| --- | --- | --- |
| `start` | `durationSeconds?`, `fps?`, `windowTitle?` | Starts an FFmpeg recording and returns its id/file. |
| `stop` | — | Finalizes the current recording. |
| `status` | — | Active recording, last recording as `current` (state, warning, analysis), and total recording count. |
| `list` | — | Recordings with ids, sizes, modified times, paths, media URLs, capture metadata and any black-capture `warning`. |
| `review` | `id?` (defaults to newest) | Contact sheet, frames, duration, width/height and approximate frame times. |
| `save_review` | `recordingId`, `title`, `surface`, `findings`, `verdict`, `timings?`, `expectedRevision?` | Saves the review to the Watchdog review ledger with `reviewer: 'desktop-agent'`. |
| `update_review` | `id`, `title?`, `surface?`, `findings?`, `timings?`, `verdict?`, `expectedRevision?` | Amends the saved review (recording identity and `createdAt` are pinned), records `reviewer: 'desktop-agent'` and a new `updatedAt`. |
| `delete_review` | `id`, `expectedRevision?` | Removes the ledger record only; the MP4 and sidecar stay on disk. |
| `list_reviews` | — | Newest-first saved reviews. |
| `get_review` | `id` | One saved review. |

Typical agent flow:

1. Call `video_reviewer { "action": "start", "durationSeconds": 30 }`.
2. Drive the UI with CUA (or inspect the shell/composer/browser) while the recording runs.
3. Call `video_reviewer { "action": "stop" }`.
4. Call `video_reviewer { "action": "review", "id": "<recording id>" }` and inspect the contact sheet and frames.
5. Call `video_reviewer { "action": "save_review", "recordingId": "<id>", "title": "...", "surface": "browser", "findings": "...", "timings": [{ "atSeconds": 12, "note": "..." }], "verdict": "changes" }`.
6. Later, `list_reviews` / `get_review` retrieves the same record.

Tool arguments are validated by the tool's JSON schema and by the review ledger. The tool never returns credential values and does not upload the recording anywhere.

## Owner API

- `GET /api/aios-video-reviewer` returns `{ ok, status, recordings, reviews, reviewsAvailable, revision }`.
- `POST /api/aios-video-reviewer` accepts `{ action, ... }` for the same actions as the tool.
- `GET /aios-video-reviewer/media?file=<relative path>` serves MP4 and review PNG files from the plugin's artifacts directory only, with `Range` support for video seeking.
- The action route is registered through `ctx.connection.fetch.register` and is owner-only; the media route is a same-origin webServer resource route scoped to the artifact directory.

## Watchdog

Watchdog's menu includes **Reviews**. That section reads the same video-review route and shows each saved review's title, verdict, surface, reviewer, recording file, findings and timed findings. Edit and delete (with confirmation) live in the Video Reviewer app; **Open Video Reviewer** launches it. The review ledger is a DSH storage domain (`aios_video_reviews`), so it survives reloads and is not a browser-local note.

## Limits and boundaries

- Recording captures whatever is displayable on the desktop (or the named window). It needs the target window visible and uncovered while recording; screen-capture permission is the operating system's normal capture policy.
- `gdigrab` window-title capture is not reliable for every accelerated window. The target can record as black even when it is on screen. Use full-desktop capture with the target in front for critical reviews. The recorder keeps the MP4 but flags a near-black result; it does not automatically retry or switch capture modes.
- Window-title matching is exact and was not reliable for a non-ASCII title in live testing. A failed `start` returns the FFmpeg error and does not add a recording to the list; it leaves only a failure sidecar under `artifacts/video-reviewer/`.
- The default capture is the full desktop. Use `windowTitle` to scope to one window.
- FFmpeg and FFprobe must be on `PATH`, or set `FFMPEG_PATH` / `FFPROBE_PATH`.
- The recording contains no audio. It is video evidence only.
- Frames are sampled at approximately 12 moments, so a very short event between samples may need a manual seek in the video. Timed findings make the intended moment explicit.
- One recording can be active at a time.
- The recording file is kept in the plugin artifacts folder. The ledger stores its file name, not a copy of the bytes; removing the artifact would leave the review record without its video.
- The reviewer field records who saved or last edited the record (`owner` or `desktop-agent`); it is an attribution label, not authentication. The tool does not by itself change the DSH profile, grant permissions, or upload anything.
- Deleting a review does not delete the recording. Cleanup of orphaned MP4 files is manual.

## Source of truth

The durable source of truth for a review is the **recording file plus the saved review record** (title, surface, findings, timed findings, verdict, reviewer, timestamps) in the Watchdog review ledger. Frames and the contact sheet are derived evidence for reading it. The agent should verify the saved finding at its recorded timestamp and then use the same review to report what changed, rather than re-deriving the problem from a fresh explanation.

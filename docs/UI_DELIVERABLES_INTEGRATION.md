# Native deliverables integration

Source: shipped `@deepseek-ai/dsh-client-ui-deliverables` `0.4.0-rc.1`, observed in DSH `0.4.0-rc.1`.

Upstream: [packages/client/ui-deliverables](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/client/ui-deliverables)

This desktop does not reimplement deliverables. It links developers to the real contract and uses the same native DSH environment.

## Model tool

```js
present({
  files: [
    { path: 'reports/report.pdf', description: 'Final report' },
  ],
})
```

The Web `standard`, `ptc`, and `cordis` presets expose `present` for final files accessible through the Session filesystem. Terminal-created files need explicit delivery for delivery cards and inline-code links.

## Durable events

| Event | Data used by deliverables |
| --- | --- |
| `deliverables/presented` | `turn`, `callId`, `files[]` |
| `workspace/changes` | `turn`, with the event sequence addressing the Host summary |

## Native Client slots

| Slot | Scope | Purpose |
| --- | --- | --- |
| `conversation.chat.turnTail` | session | Ordered feature contributions before a completed Turn's action row. |
| `deliverables.file.actions` | session | Open or reveal one delivered file through authorized Session event coordinates. |
| `deliverables.review.file.actions` | session | The same native actions inside a changed-file review tab. |

The file-action owner props are `actionUrl`, `available`, `pending`, and `onAction(action, application?)`.

## Right-Sidebar review

| Property | Value |
| --- | --- |
| Kind | `changes-review` |
| Tab id | `@deepseek-ai/dsh-client-ui-deliverables` |
| Preferred band | `builtin` |
| Address pattern | `dsh-resource://changes-review/**` |
| Address format | `dsh-resource://changes-review/session/<sessionId>/<seq>/<turn>` |

Changed-file rows open this tab on the selected file index. Delivery cards preview the declared file in the Sidebar.

## Authenticated Host routes

These routes are owned by the shipped deliverables plugin. They are authenticated by the DSH Host connection and are not a public unauthenticated API.

| Method | Path | Query / response |
| --- | --- | --- |
| GET | `/api/present.host` | `{ name, available, fileManager }`, where `fileManager` is `finder`, `explorer`, `directory`, or `null`. |
| POST | `/api/present.open` | `sessionId`, `seq`, `index`; optional `action=reveal` or `application=<handler>`. |
| GET | `/api/changes.summary` | `sessionId`, `seq`. |
| GET | `/api/changes.diff` | `sessionId`, `seq`, `index`. |
| POST | `/api/changes.open` | `sessionId`, `seq`, `index`; optional `action=reveal` or `application=<handler>`. |

## Current limits to design around

- A changed-file comparison is the turn snapshot, not the current file, and drawing stops after 5,000 lines.
- Declarations preserve paths, not file bytes. Missing files return 404 when reopened or transferred.
- Native open/reveal requires a serving Host desktop. Sidebar preview still works without one.
- Inline-code mentions match exact paths, unique argument aliases, or unique basenames only. Suffix matching is not used.
- Inline local images require an HTTP(S) page; DSH Desktop `dsh-app:` pages do not support that file route.

## What this desktop adds

The desktop’s **API specs** and **Deliverables** windows present these facts to developers. They do not add routes, intercept file actions, patch the deliverables package, or render synthetic delivery cards. To see real cards, ask the agent to create a file, call `present`, and inspect the native chat turn tail.

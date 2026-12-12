# Expected findings

Results of `dita-check` (dita-tools `dev` with `@dita-viewer/core` 1.2.0; rows marked "fixed" no longer occur with the later core) on this corpus, and whether each is correct.
Update this file when a check changes.

## Clean roots (should have no errors)

| Root | Reported | Verdict |
| --- | --- | --- |
| `maps/suite.ditamap` | `format-mismatch` error on `topics/misc/bundle.dita` (`<dita>` ditabase root) | **False positive** (fixed in core after 1.2.0) - ditabase is valid DITA |
| | `validation` warnings "Topic `<glossentry>` has no `<title>`", "Root element `<dita>` is not a DITA topic" | **False positive** (fixed in core after 1.2.0) - glossentry has `glossterm`; `dita` is a valid root |
| | `format-mismatch` error on `<ditavalref href="...ditaval">` | **False positive** (fixed in core after 1.2.0) - ditavalref points at a DITAVAL by design |
| | `missing-navtitle` warning on `modules/mesher.ditamap` (`scope="peer"`) | Correct; navtitle is optional for a peer map, arguably too noisy |
| `maps/suite-book.ditamap` | `unreferenced-link` warnings for three topics only linked from other topics | Correct (they are in `suite.ditamap`, not in the book) |
| `zh-CN/suite.ditamap` | `resource-only-target`, `unreferenced-link` warnings | Correct for this partial map |
| `learning/course.ditamap` | `format-mismatch` error on `learningObjectMapRef` -> `lessons.ditamap` | **False positive** (fixed in core after 1.2.0) - the learning mapref specialization is a map reference |
| `scheme/subject-scheme.ditamap` | `format-mismatch` error on `schemeref` -> `other-scheme.ditamap` | **False positive** (fixed in core after 1.2.0) - schemeref is a map reference |

## defects/defects.ditamap

| Defect | Expected check | Reported? |
| --- | --- | --- |
| Missing topicref/keydef/mapref target | `missing-reference` | yes |
| Wrong-case file name | `incorrect-case-reference` | yes |
| Circular map reference | `recursive-reference` | yes |
| Malformed XML | `dita-parse` / `validation` | yes |
| No DOCTYPE (no `@class`) | `class-format` | yes |
| Duplicate key | `duplicate-key` | yes |
| Undefined keyref/conkeyref | `undefined-key` | yes |
| Missing image | `missing-resource` | yes |
| Duplicate element id in one topic | `duplicate-element-id` | yes |
| conref to missing id / file | `invalid-id-reference` / `missing-reference` | yes |
| xref to missing element id in an existing topic | `invalid-id-reference` | yes |
| xref to missing **topic id** (`file.dita#no-such-topic`) | `invalid-ref-topic-id` | yes (core after `core-ref-checks`) |
| Local xref to a missing id (`#broken-links/nowhere`) | `invalid-id-reference` | yes (core after `core-ref-checks`) |
| Orphan topic (`defects/topics/orphan.dita`, nothing points at it) | `unreferenced-file` | yes, when `dita-check.json` sets `"orphans": true` (dita-check after `dita-tools-orphans`); `topics/unreferenced.dita` is reached by a keydef, so it is **not** an orphan |
| Unused key (`unused-key`) | unused key | opt-in in core (`reportUnreferencedKeys`), not exposed by dita-check yet |
| Same topic id in two files (`same-topic-id.dita`) | none (legal) | reported as an error `duplicate-id` - questionable |

`wrong-input.dita` is for the CLI: `dita-check defects/topics/wrong-input.dita` must exit 2 ("not a DITA map").

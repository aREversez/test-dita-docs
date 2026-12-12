# test-dita-docs

A synthetic DITA 1.3 corpus ("Mesher Suite", a fictional CAE product) built to exercise
[dita-tools](https://github.com/aREversez/dita-tools) (`dita-check`, `@dita-viewer/core`).
It tries to touch almost every DITA construct: all OASIS topic types, learning/machinery/classification
specializations, bookmaps, subject schemes, keys and key scopes, conref/conkeyref/conrefend/conaction,
reltables, profiling and DITAVAL, indexing, SVG/MathML/hazard/equation domains, images, Chinese file names, and a
Chinese mirror.

Every file outside `defects/` is validated against the official OASIS DITA 1.3 DTDs
(`xmllint --valid`). Everything under `defects/` is deliberately broken; see
[EXPECTED-FINDINGS.md](EXPECTED-FINDINGS.md).

## Layout

| Path | What it holds |
| --- | --- |
| `maps/suite.ditamap` | Root map: topichead/topicgroup/topicset/topicsetref, mapref, reltable, ditavalref, scopes, chunking, cascade |
| `maps/suite-book.ditamap` | Bookmap with frontmatter, parts, chapters, appendices, backmatter, bookmeta |
| `maps/common/` | `keys.ditamap` (keydefs), `reltable.ditamap`, `glossary.ditamap` |
| `maps/modules/` | Two key-scoped sub-maps defining the same key `run-cmd` differently |
| `topics/intro,concepts,tasks,reference,troubleshooting,glossary,safety,misc,reuse` | Topics by type |
| `topics/learning/`, `learning/` | Learning topics and learning maps |
| `topics/machinery/` | Machinery task (task requirements domain) |
| `classify/`, `scheme/` | Classification map and subject scheme |
| `ditaval/` | Two DITAVAL filters |
| `zh-CN/` | Chinese mirror of two topics (same ids as English) |
| `images/` | PNG, SVG, MathML sources |
| `defects/` | Deliberate defects (do not fix) |

## Running dita-check

```sh
npx dita-check maps/suite.ditamap --root .
npx dita-check maps/suite-book.ditamap --root .
npx dita-check zh-CN/suite.ditamap --root .
npx dita-check defects/defects.ditamap --root .
```

Run sub-maps (`maps/modules`, `learning`, `classify`) only through a root map that supplies the shared keys;
on their own they report undefined keys by design.

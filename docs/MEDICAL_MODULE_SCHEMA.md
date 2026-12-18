# Medical module schema

Catalog envelope: `{schema: 1, modules: MedicalModule[]}`. The catalogue loader caps module count and validates each record. Each module contains stable ID, integer version, title and aliases, specialty, system, region, stable structure IDs, learning objectives, explanation, geometry references, animation reference, related conditions, source references, licensing, review state, limitations, audience and locale-tagged translations.

Animation schema 1 bounds duration to 1–600 seconds, cues to 256 and chapters to 32. Cue targets are a fixed enum and bounded ID string. Times must be finite, monotonic and within duration. Data objects are copied before use. HTML and script-bearing content are never inserted.

A module currently requires empty geometry references pending an asset manifest link. The schema is a runtime validator, not a full JSON Schema document or publishing API.

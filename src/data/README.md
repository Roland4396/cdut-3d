# Survey provenance

`cdut-survey.json` is the checked-in, runtime-independent derivative of the supplied `cdut_manifest.json` and `cdut_survey_geometry.json`. Geometry: © OpenStreetMap contributors, available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The repository's code license does not supersede that data license.

To regenerate from the original survey directory:

```sh
python3 scripts/import-survey.py /path/to/cdut-survey
```

The importer uses the manifest boundary, lake, island, museum parts and 196 building IDs. For ordinary buildings it retains the manifest's oriented measurements **and** the corresponding traced polygon from the full survey. Relation fragments are joined by endpoint, reversing ways when needed. Inner and outer rings remain distinct: for example, the two courts of the water library are holes, not roof paint. Roads and canal banks are cut at the model perimeter before reaching either renderer.

The horizontal mapping is a translation about pixel (980,840), followed by division by 115. The second coordinate increases southward. Elevations, facade subdivisions, close-up details and vegetation are procedural interpretations; they are not OSM survey attributes. The three tagged canal crossings use road geometries. The additional museum-side pedestrian crossing, stone causeway, forecourt details and some unnamed residential block assignments are inferred from the field notes. Tree positions are deterministic clearance-tested samples, not a tree inventory.

# Lessons (newest first)

## 2026-12-17: a member is not a physical element
- **What happened:** I proposed measuring sag "relative to each member's own ends". Levels split one span into several members at load points. Simple span is two 3 m members, and truss chords split at every panel point. So the midspan node is a member end, and the measure would read zero there.
- **Rule:** anything defined per physical element is computed over **collinear member chains**, bounded by supports and angled joints. That covers deflection relative to supports, buckling length and LTB length. Before proposing a per-member measure, check it on `span`, `warren` and `arch` in `LV`.

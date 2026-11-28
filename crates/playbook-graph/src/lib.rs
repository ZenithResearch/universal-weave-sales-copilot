//! Replaceable graph boundary for portable sales playbooks.
//!
//! Portable JSON remains authoritative. `universal-weave` is used only for its
//! validated, ordered DAG representation and never leaks into public contracts.

use std::{
    collections::{BTreeSet, HashMap, HashSet, VecDeque, hash_map::RandomState},
    error::Error,
    fmt::{self, Display, Formatter},
};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use universal_weave::independent::{IndependentNode, IndependentWeave};
use universal_weave::indexmap::IndexSet;
use universal_weave::{IndependentContents, SortableWeave, Weave};

/// Pinned upstream version exercised by this adapter.
pub const UNIVERSAL_WEAVE_VERSION: &str = "0.4.4";

type NodeKey = u32;
type Hasher = RandomState;
type UpstreamWeave = IndependentWeave<NodeKey, NodeContents, GraphMetadata, Hasher>;

/// Portable subset required by the topology adapter.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PlaybookDocument {
    /// Stable playbook identity.
    pub playbook_id: String,
    /// Immutable published version.
    pub version: u32,
    /// Declared roots. They must match roots derived from edges.
    pub roots: Vec<String>,
    /// Conversational moves.
    pub nodes: Vec<NodeDocument>,
    /// Directed acyclic links.
    pub edges: Vec<EdgeDocument>,
}

/// Portable node fields used by the graph boundary.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct NodeDocument {
    /// Stable identifier within the playbook.
    pub id: String,
    /// Product-owned node kind.
    pub kind: String,
    /// Human-readable label.
    pub label: String,
    /// Approved guidance text.
    pub guidance: String,
    /// Archived nodes remain readable but do not disappear from old versions.
    #[serde(default)]
    pub archived: bool,
    /// Mandatory items are checked by the application layer.
    #[serde(default)]
    pub mandatory: Option<MandatoryDocument>,
}

/// Mandatory-item subset used for reachability validation.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MandatoryDocument {
    /// Whether this move must occur.
    pub required: bool,
}

/// Portable edge fields used by the graph boundary.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EdgeDocument {
    /// Parent node identifier.
    pub source: String,
    /// Child node identifier.
    pub target: String,
    /// Stable sibling order; lower values come first.
    pub priority: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct NodeContents {
    id: String,
    kind: String,
    label: String,
    guidance: String,
    archived: bool,
}

impl IndependentContents for NodeContents {}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct GraphMetadata {
    playbook_id: String,
    version: u32,
}

/// Validation failures at the portable/upstream boundary.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GraphError {
    /// JSON could not decode into the portable subset.
    InvalidJson(String),
    /// Node identifier occurs more than once.
    DuplicateNode(String),
    /// Edge occurs more than once.
    DuplicateEdge(String, String),
    /// A root or edge points to an unknown node.
    MissingNode(String),
    /// A node points to itself.
    SelfEdge(String),
    /// Edges contain a cycle.
    Cycle,
    /// Declared roots differ from topology-derived roots.
    RootMismatch {
        declared: Vec<String>,
        derived: Vec<String>,
    },
    /// The upstream crate rejected an otherwise portable insertion.
    UpstreamRejected(String),
    /// The final upstream structure failed its own invariant check.
    UpstreamInvalid,
}

impl Display for GraphError {
    fn fmt(&self, formatter: &mut Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidJson(error) => {
                write!(formatter, "invalid portable playbook JSON: {error}")
            }
            Self::DuplicateNode(id) => write!(formatter, "duplicate node: {id}"),
            Self::DuplicateEdge(source, target) => {
                write!(formatter, "duplicate edge: {source} -> {target}")
            }
            Self::MissingNode(id) => write!(formatter, "missing node reference: {id}"),
            Self::SelfEdge(id) => write!(formatter, "self edge is not allowed: {id}"),
            Self::Cycle => formatter.write_str("playbook edges contain a cycle"),
            Self::RootMismatch { declared, derived } => {
                write!(
                    formatter,
                    "declared roots {declared:?} do not match derived roots {derived:?}"
                )
            }
            Self::UpstreamRejected(id) => write!(formatter, "universal-weave rejected node: {id}"),
            Self::UpstreamInvalid => {
                formatter.write_str("universal-weave invariant validation failed")
            }
        }
    }
}

impl Error for GraphError {}

/// Application-facing graph operations. No upstream types cross this port.
pub trait PlaybookGraph {
    /// Loads and validates a portable JSON document.
    fn from_json(value: Value) -> Result<Self, GraphError>
    where
        Self: Sized;
    /// Returns the unchanged authoritative portable document.
    fn export_portable(&self) -> Value;
    /// Returns ordered root identifiers.
    fn roots(&self) -> Vec<String>;
    /// Returns ordered child identifiers.
    fn children(&self, id: &str) -> Option<Vec<String>>;
    /// Returns a stable topological ordering.
    fn ordered_nodes(&mut self) -> Vec<String>;
    /// Returns whether a node exists.
    fn contains(&self, id: &str) -> bool;
    /// Rechecks upstream invariants.
    fn validate(&self) -> bool;
}

/// Immutable adapter backed by `universal_weave::independent::IndependentWeave`.
pub struct UniversalWeaveGraph {
    upstream: UpstreamWeave,
    key_by_id: HashMap<String, NodeKey>,
    id_by_key: Vec<String>,
    original: Value,
}

impl UniversalWeaveGraph {
    fn id_for_key(&self, key: NodeKey) -> String {
        self.id_by_key[key as usize].clone()
    }
}

impl PlaybookGraph for UniversalWeaveGraph {
    fn from_json(value: Value) -> Result<Self, GraphError> {
        let document: PlaybookDocument = serde_json::from_value(value.clone())
            .map_err(|error| GraphError::InvalidJson(error.to_string()))?;
        let topology = validate_document(&document)?;

        let key_by_id: HashMap<String, NodeKey> = document
            .nodes
            .iter()
            .enumerate()
            .map(|(index, node)| (node.id.clone(), index as NodeKey))
            .collect();
        let id_by_key = document
            .nodes
            .iter()
            .map(|node| node.id.clone())
            .collect::<Vec<_>>();
        let mut upstream = IndependentWeave::with_capacity(
            document.nodes.len(),
            GraphMetadata {
                playbook_id: document.playbook_id.clone(),
                version: document.version,
            },
        );

        let nodes_by_id = document
            .nodes
            .iter()
            .map(|node| (node.id.as_str(), node))
            .collect::<HashMap<_, _>>();
        for id in topology.order {
            let source = nodes_by_id[id.as_str()];
            let from = topology
                .parents
                .get(&id)
                .into_iter()
                .flatten()
                .map(|parent| key_by_id[parent])
                .collect::<IndexSet<_, Hasher>>();
            let node = IndependentNode {
                id: key_by_id[&id],
                from,
                to: IndexSet::with_hasher(Hasher::new()),
                active: false,
                bookmarked: false,
                contents: NodeContents {
                    id: source.id.clone(),
                    kind: source.kind.clone(),
                    label: source.label.clone(),
                    guidance: source.guidance.clone(),
                    archived: source.archived,
                },
            };
            if !upstream.insert(node) {
                return Err(GraphError::UpstreamRejected(id));
            }
        }

        let priorities = document
            .edges
            .iter()
            .map(|edge| {
                (
                    (key_by_id[&edge.source], key_by_id[&edge.target]),
                    edge.priority,
                )
            })
            .collect::<HashMap<_, _>>();
        for parent in key_by_id.values().copied() {
            upstream.sort_children_by_id(&parent, |left, right| {
                priorities
                    .get(&(parent, *left))
                    .copied()
                    .unwrap_or(u32::MAX)
                    .cmp(
                        &priorities
                            .get(&(parent, *right))
                            .copied()
                            .unwrap_or(u32::MAX),
                    )
                    .then_with(|| left.cmp(right))
            });
        }

        if !upstream.validate() {
            return Err(GraphError::UpstreamInvalid);
        }

        Ok(Self {
            upstream,
            key_by_id,
            id_by_key,
            original: value,
        })
    }

    fn export_portable(&self) -> Value {
        self.original.clone()
    }

    fn roots(&self) -> Vec<String> {
        self.upstream
            .roots()
            .iter()
            .map(|key| self.id_for_key(*key))
            .collect()
    }

    fn children(&self, id: &str) -> Option<Vec<String>> {
        let key = self.key_by_id.get(id)?;
        self.upstream.get_children(key).map(|children| {
            children
                .iter()
                .map(|child| self.id_for_key(*child))
                .collect()
        })
    }

    fn ordered_nodes(&mut self) -> Vec<String> {
        let mut keys = Vec::with_capacity(self.id_by_key.len());
        self.upstream.get_ordered_identifiers(&mut keys);
        keys.into_iter().map(|key| self.id_for_key(key)).collect()
    }

    fn contains(&self, id: &str) -> bool {
        self.key_by_id
            .get(id)
            .is_some_and(|key| self.upstream.contains(key))
    }

    fn validate(&self) -> bool {
        self.upstream.validate()
    }
}

struct Topology {
    order: Vec<String>,
    parents: HashMap<String, Vec<String>>,
}

fn validate_document(document: &PlaybookDocument) -> Result<Topology, GraphError> {
    let mut known = HashSet::with_capacity(document.nodes.len());
    for node in &document.nodes {
        if !known.insert(node.id.clone()) {
            return Err(GraphError::DuplicateNode(node.id.clone()));
        }
    }

    for root in &document.roots {
        if !known.contains(root) {
            return Err(GraphError::MissingNode(root.clone()));
        }
    }

    let mut seen_edges = HashSet::with_capacity(document.edges.len());
    let mut indegree = known
        .iter()
        .map(|id| (id.clone(), 0_usize))
        .collect::<HashMap<_, _>>();
    let mut children = known
        .iter()
        .map(|id| (id.clone(), Vec::new()))
        .collect::<HashMap<_, _>>();
    let mut parents = known
        .iter()
        .map(|id| (id.clone(), Vec::new()))
        .collect::<HashMap<_, _>>();

    let mut ordered_edges = document.edges.iter().collect::<Vec<_>>();
    ordered_edges.sort_by_key(|edge| edge.priority);
    for edge in ordered_edges {
        if !known.contains(&edge.source) {
            return Err(GraphError::MissingNode(edge.source.clone()));
        }
        if !known.contains(&edge.target) {
            return Err(GraphError::MissingNode(edge.target.clone()));
        }
        if edge.source == edge.target {
            return Err(GraphError::SelfEdge(edge.source.clone()));
        }
        if !seen_edges.insert((edge.source.clone(), edge.target.clone())) {
            return Err(GraphError::DuplicateEdge(
                edge.source.clone(),
                edge.target.clone(),
            ));
        }
        *indegree.get_mut(&edge.target).expect("known target") += 1;
        children
            .get_mut(&edge.source)
            .expect("known source")
            .push(edge.target.clone());
        parents
            .get_mut(&edge.target)
            .expect("known target")
            .push(edge.source.clone());
    }

    let derived = document
        .nodes
        .iter()
        .filter(|node| indegree[&node.id] == 0)
        .map(|node| node.id.clone())
        .collect::<Vec<_>>();
    let original_order = document
        .nodes
        .iter()
        .enumerate()
        .map(|(index, node)| (node.id.clone(), index))
        .collect::<HashMap<_, _>>();
    let mut ready = derived.clone();
    ready.sort_by_key(|id| original_order[id]);
    let mut queue = VecDeque::from(ready);
    let mut order = Vec::with_capacity(document.nodes.len());

    while let Some(id) = queue.pop_front() {
        order.push(id.clone());
        for child in &children[&id] {
            let count = indegree.get_mut(child).expect("known child");
            *count -= 1;
            if *count == 0 {
                let position = queue
                    .iter()
                    .position(|queued| original_order[queued] > original_order[child])
                    .unwrap_or(queue.len());
                queue.insert(position, child.clone());
            }
        }
    }

    if order.len() != document.nodes.len() {
        return Err(GraphError::Cycle);
    }

    if document.roots.iter().cloned().collect::<BTreeSet<_>>()
        != derived.iter().cloned().collect::<BTreeSet<_>>()
    {
        return Err(GraphError::RootMismatch {
            declared: document.roots.clone(),
            derived,
        });
    }

    Ok(Topology { order, parents })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn playbook() -> Value {
        json!({
            "schema_version": "0.1.0",
            "playbook_id": "discovery",
            "version": 3,
            "status": "published",
            "identity": { "name": "Discovery", "motion": "Outbound", "offer": "Audit" },
            "roots": ["opening"],
            "nodes": [
                { "id": "opening", "kind": "opening", "label": "Open", "guidance": "Ask permission." },
                { "id": "problem", "kind": "discovery", "label": "Problem", "guidance": "Explore pain." },
                { "id": "timing", "kind": "qualification", "label": "Timing", "guidance": "Explore timing." },
                { "id": "proof", "kind": "proof", "label": "Proof", "guidance": "Use approved proof." }
            ],
            "edges": [
                { "source": "opening", "target": "problem", "priority": 0 },
                { "source": "opening", "target": "timing", "priority": 1 },
                { "source": "problem", "target": "proof", "priority": 0 },
                { "source": "timing", "target": "proof", "priority": 0 }
            ]
        })
    }

    #[test]
    fn loads_a_converging_dag_and_preserves_order() {
        let mut graph = UniversalWeaveGraph::from_json(playbook()).expect("valid graph");
        assert!(graph.validate());
        assert_eq!(graph.roots(), ["opening"]);
        assert_eq!(
            graph.children("opening").expect("children"),
            ["problem", "timing"]
        );
        assert_eq!(graph.children("problem").expect("children"), ["proof"]);
        assert_eq!(graph.children("timing").expect("children"), ["proof"]);
        assert_eq!(
            graph.ordered_nodes(),
            ["opening", "problem", "timing", "proof"]
        );
    }

    #[test]
    fn round_trips_the_authoritative_document_without_using_crate_serialization() {
        let source = playbook();
        let graph = UniversalWeaveGraph::from_json(source.clone()).expect("valid graph");
        assert_eq!(graph.export_portable(), source);
    }

    #[test]
    fn rejects_missing_references() {
        let mut source = playbook();
        source["edges"][0]["target"] = json!("missing");
        assert_eq!(
            UniversalWeaveGraph::from_json(source).err(),
            Some(GraphError::MissingNode("missing".into()))
        );
    }

    #[test]
    fn rejects_cycles_before_the_upstream_boundary() {
        let mut source = playbook();
        source["edges"].as_array_mut().expect("edges").push(json!({
            "source": "proof", "target": "opening", "priority": 0
        }));
        assert_eq!(
            UniversalWeaveGraph::from_json(source).err(),
            Some(GraphError::Cycle)
        );
    }

    #[test]
    fn validates_a_forty_node_chain() {
        let nodes = (0..40)
            .map(|index| {
                json!({
                    "id": format!("node-{index}"),
                    "kind": "custom",
                    "label": format!("Node {index}"),
                    "guidance": "Fixture guidance"
                })
            })
            .collect::<Vec<_>>();
        let edges = (0..39)
            .map(|index| {
                json!({
                    "source": format!("node-{index}"),
                    "target": format!("node-{}", index + 1),
                    "priority": 0
                })
            })
            .collect::<Vec<_>>();
        let source = json!({
            "schema_version": "0.1.0",
            "playbook_id": "forty",
            "version": 1,
            "status": "published",
            "identity": { "name": "Forty", "motion": "Test", "offer": "Test" },
            "roots": ["node-0"],
            "nodes": nodes,
            "edges": edges
        });
        let mut graph = UniversalWeaveGraph::from_json(source).expect("valid 40-node graph");
        assert_eq!(graph.ordered_nodes().len(), 40);
        assert!(graph.validate());
    }
}

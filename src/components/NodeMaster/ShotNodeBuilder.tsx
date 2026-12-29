import {
    ReactFlow,
    Background,
    Controls,
    MiniMap,
    useNodesState,
    useEdgesState,
    addEdge,
    Panel,
    type Edge,
    SelectionMode,
    ReactFlowProvider,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "../../css/Nodegraph.css";
import { Button, ButtonGroup, Dropdown, DropdownButton, Stack } from "react-bootstrap";
import type { LocalJson } from "../../classes/fileSystem/LocalJson";

import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleNodeDefinition } from "./Nodes/GoogleTextModelNode";
import { LocalImageNodeDefinition } from "./Nodes/LocalImageNode";
import { LocalFileProvider } from "./Context/LocalFileContext";
import { useNodeGraphApi } from "./nodeGraphApi";
import { FlowClipboard } from "./Tools/FLowClipboard";
import { toJS } from "mobx";
import { KlingNodeDefinition } from "./Nodes/KlingNode";
import { ShotTasksNodeDefinition } from "./Nodes/ShotTasksNode";
import { MergeNodeDefinition } from "./Nodes/MergeNode";
// import { HappyWanNodeDefinition } from "./Nodes/HappyWanNode";
import { SeedanceNodeDefinition } from "./Nodes/SeedanceNode";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClapperboard, faCopy, faFileArrowDown, faFilm, faFloppyDisk, faPlus, faTerminal, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import { Scene } from "../../classes/Scene";
import { GptNodeDefinition } from "./Nodes/GptNode";
import { TimelineNodeDefinition } from "./Nodes/TimeLineNode";
import { VoiceDubLineSelector } from "./Nodes/VoiceDubLineSelector";
import { ScriptNodeDefinition } from "./Nodes/ScriptNode";
import { TestNodeDefinition } from "./Nodes/TestNode";
import type { NodeDefinitionMetadata } from "./NodeDefinition/NodeDefinition";
import { TextNodeDefinition } from "./Nodes/TextNode";
import { LocalFileToPathNodeDefinition } from "./Nodes/LocalFileToPathNode";
import { MultiTextNodeDefinition } from "./Nodes/MultiTextNode";
import { RegexSplitNodeDefinition } from "./Nodes/RegexSplitNode";
import { Shot } from "../../classes/Shot";
import { CommentNodeDefinition } from "./Nodes/CommentNode";

export const nodeDefinitions = {
    textNode: TextNodeDefinition,
    localImageNode: LocalImageNodeDefinition,
    googleAiNode: GoogleNodeDefinition,
    gptNode: GptNodeDefinition,
    klingNode: KlingNodeDefinition,
    seedanceNode: SeedanceNodeDefinition,
    // happyWanNode: HappyWanNodeDefinition, // Pending Alibaba account verification.
    tasksNode: ShotTasksNodeDefinition,
    mergeNode: MergeNodeDefinition,
    timelineNode: TimelineNodeDefinition,
    voiceDubLineSelector: VoiceDubLineSelector,
    scriptNode: ScriptNodeDefinition,
    testNode: TestNodeDefinition,
    localFileToPathNode: LocalFileToPathNodeDefinition,
    multiTextNode: MultiTextNodeDefinition,
    regexSplitNode: RegexSplitNodeDefinition,
    commentNode: CommentNodeDefinition,
} as const;

export const nodeTypes = Object.fromEntries(
    Object.entries(nodeDefinitions).map(([type, definition]) => [type, definition.component,])
);

export type NodeType = keyof typeof nodeDefinitions;

export const MultiInputNodes = [
    "googleAiNode",
    "mergeNode",
    "gptNode",
    "timelineNode",
];


interface SceneNodeBuilderProps {
    nodegraphJson: LocalJson;
}

export const SceneNodeBuilderWithProvider: React.FC<SceneNodeBuilderProps> = ({ nodegraphJson }) => {
    return <ReactFlowProvider>
        <SceneNodeBuilder nodegraphJson={nodegraphJson} />
    </ReactFlowProvider>
}

export const SceneNodeBuilder: React.FC<SceneNodeBuilderProps> = ({ nodegraphJson }) => {
    const [nodes, setNodes, onNodesChange] = useNodesState<any>([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<any>([]);

    // Listen To ALT Pressd for navigation
    const [altPressed, setAltPressed] = useState(false);
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Alt") { setAltPressed(true); } };
        const handleKeyUp = (e: KeyboardEvent) => { if (e.key === "Alt") { setAltPressed(false); } };
        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);
        };
    }, []);

    // Minimap Toggle
    const [showMiniMap, setShowMiniMap] = useState(false);
    const toggleMiniMap = useCallback(() => { setShowMiniMap((v) => !v); }, []);

    const nodegraph_api = useNodeGraphApi();

    const exportFlow = useCallback(async () => {
        await nodegraphJson.updateField("nodegraphs/nodegraph_001", { nodes, edges, });
        setIsDirty(false);
        console.log("\x1b[94m[Nodegraph]GRAPH SAVED\x1b[0m");
    }, [nodegraphJson, nodes, edges]);


    const loadFlow = useCallback(() => {
        const loaded_ng = toJS(nodegraphJson.getField("nodegraphs/nodegraph_001"))
        if (loaded_ng) {
            setNodes(loaded_ng.nodes);
            setEdges(loaded_ng.edges);
        }
        else {
            setNodes([]);
            setEdges([]);
        }
    }, [nodegraphJson]);

    useEffect(() => { loadFlow(); }, [nodegraphJson, loadFlow])

    // Saving
    const latestGraph = useRef<{
        nodes: any[];
        edges: any[];
    }>({ nodes: [], edges: [] });
    const [isDirty, setIsDirty] = useState(false);

    useEffect(() => {
        latestGraph.current = { nodes, edges };
        //console.log("Nodes and Edges Changed", nodes, edges);
        const saved = toJS(nodegraphJson.getField("nodegraphs/nodegraph_001"));
        const changed =
            JSON.stringify(saved?.nodes ?? []) !== JSON.stringify(nodes) ||
            JSON.stringify(saved?.edges ?? []) !== JSON.stringify(edges);
        setIsDirty(changed);
    }, [nodes, edges]);

    // AUTOSAVE 
    useEffect(() => {
        if (!isDirty) return;
        const timer = setTimeout(() => {
            exportFlow();
            //console.log("AUTOSAVED")
        }, 2000);
        return () => clearTimeout(timer);
    }, [nodes, edges, isDirty, exportFlow]);

    useEffect(() => {
        return () => {
            if (latestGraph.current.nodes.length == 0) return;
            console.log("[Nodegraph] Graph Closed, saving...", latestGraph.current);
            nodegraphJson.updateField(
                "nodegraphs/nodegraph_001",
                latestGraph.current
            );
        };
    }, [nodegraphJson]);

    const onDragOver = useCallback((event: any) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    }, []);

    //const scene = (nodegraphJson.parentFolder! instanceof Scene) ? nodegraphJson.parentFolder : nodegraphJson.parentFolder.
    const scene = nodegraphJson.getParentOfType(Scene);

    return <div style={{
        width: "100%",
        height: "80vh",
    }}>
        <LocalFileProvider local_file={nodegraphJson}>

            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={(c) =>
                    //setEdges((eds) => addEdge(c, eds))                
                    setEdges((eds) => {
                        const filtered = eds.filter(
                            (e) =>
                                !(
                                    e.target === c.target &&
                                    e.targetHandle === c.targetHandle
                                )
                        );
                        return addEdge(c, filtered);
                    })
                }
                colorMode={'dark'}
                snapToGrid
                snapGrid={[20, 20]} // grid size (x, y)

                multiSelectionKeyCode="Shift"
                selectionKeyCode="Shift"

                selectionOnDrag={!altPressed}
                selectionMode={SelectionMode.Partial}

                //panOnDrag={[1]} // only middle mouse button pans the canvas
                panOnDrag={altPressed ? [0, 1] : [1]}

                //selectionOnDrag={false} // left drag won't create a selection box
                elementsSelectable={true} // nodes selectable with left click
                nodesDraggable={true} // nodes still draggable (see note below)


                minZoom={0.025}
                maxZoom={20}

                deleteKeyCode={["Delete"]}

                onNodesDelete={(deleted) => {
                    setNodes((nds) => nds.filter((n) => !deleted.find((d) => d.id === n.id)));
                }}

                onEdgesDelete={(deletedEdges) => {
                    // remove deleted ones
                    const remaining = edges.filter((e) => !deletedEdges.some((d) => d.id === e.id));

                    // Update MultiInputNodes
                    const remapped: Edge[] = [...remaining];
                    nodes.forEach((n) => {
                        if (MultiInputNodes.includes(n.type)) {
                            const incoming = remaining.filter((e) => e.target === n.id)
                                .sort((a, b) => {
                                    const aIndex = parseInt(a.targetHandle?.replace("input_", "") ?? "0");
                                    const bIndex = parseInt(b.targetHandle?.replace("input_", "") ?? "0");
                                    return aIndex - bIndex;
                                });

                            // reassign sequentially
                            incoming.forEach((edge, index) => {
                                const idx = remapped.findIndex((e) => e.id === edge.id);
                                if (idx === -1) return;
                                remapped[idx] = { ...edge, targetHandle: `input_${index}`, };
                            });
                        }
                    })

                    setEdges(remapped);
                }}

                defaultEdgeOptions={{
                    style: {
                        strokeWidth: 5,
                        stroke: "#81b5ff",
                    },
                }}

                onDrop={async (e) => {
                    e.preventDefault();
                    //console.log("DROP IT", e);

                    const local_file_path = e.dataTransfer.getData("LocalFilePath");
                    if (local_file_path) {
                        //console.log(local_file_path, e);
                        console.log("[Nodegraph] Drop From Local File");
                        nodegraph_api.addNode("localImageNode",
                            nodegraph_api.screenToFlowPosition({ x: e.clientX, y: e.clientY })
                            , { path: local_file_path }, [300, 400]);
                        return;
                    }

                    const addNode = e.dataTransfer.getData("addNode");
                    if (addNode) {
                        console.log("[Nodegraph] Drop Node");
                        nodegraph_api.addNode(addNode as NodeType,
                            nodegraph_api.screenToFlowPosition({ x: e.clientX, y: e.clientY }));
                        return;
                    }

                    const files = Array.from(e.dataTransfer.files);
                    if (files.length > 0) {
                        console.log("[Nodegraph] DROP FILE", files);
                        const parentFolder = nodegraphJson.parentFolder;
                        const save_files = await parentFolder!.saveFiles(files);
                        let offset = 0;
                        for (const file of save_files) {
                            nodegraph_api.addNode("localImageNode",
                                nodegraph_api.screenToFlowPosition({ x: e.clientX, y: e.clientY + offset })
                                , { path: file.path }, [300, 400]);
                            offset += 300;
                        }
                    }


                }}
                onDragOver={onDragOver}


            >
                <Background bgColor="#313131" />
                <Controls />
                {showMiniMap ? <MiniMap /> : null}

                <FlowClipboard />

                <Panel position="top-left">
                    <Stack gap={1}>
                        {scene &&
                            <DropdownButton
                                as={ButtonGroup}
                                drop={'end'}
                                variant="secondary"
                                title={nodegraphJson.parentFolder!.name}
                            >
                                <Dropdown.Item eventKey={scene.name} onClick={() => scene.selectShot(null)}>
                                    <FontAwesomeIcon icon={faClapperboard} />
                                    {scene.name}
                                </Dropdown.Item>
                                <Dropdown.Divider />
                                {scene?.shots_ordered.map((shot) => {
                                    return <Dropdown.Item eventKey={shot.name} onClick={() => scene.selectShot(shot)}>
                                        <FontAwesomeIcon icon={faFilm} />
                                        {shot.name}
                                    </Dropdown.Item>
                                })}
                                <Dropdown.Divider />
                                <Dropdown.Item eventKey="1" onClick={async () => {
                                    const new_shot = await scene.createShot();
                                    scene.selectShot(new_shot);
                                }} >
                                    <FontAwesomeIcon icon={faPlus} />
                                    Add Shot
                                </Dropdown.Item>

                                <Dropdown.Item eventKey="1" onClick={async () => {
                                    const shotName = prompt("Enter new shot name:");
                                    if (!shotName) return;
                                    const new_shot = await scene.createShot(shotName);
                                    scene.selectShot(new_shot);
                                }} >
                                    <FontAwesomeIcon icon={faPlus} />
                                    Add Named Shot
                                </Dropdown.Item>




                                {nodegraphJson.parentFolder instanceof Shot && <>
                                    <Dropdown.Item eventKey="2"><FontAwesomeIcon icon={faCopy} /> Duplicate Shot</Dropdown.Item>
                                    <Dropdown.Item eventKey="2" onClick={() => {
                                        nodegraphJson.parentFolder?.delete(true);
                                        scene.selectShot(null);
                                    }}><FontAwesomeIcon icon={faTrashCan} /> Delete Shot</Dropdown.Item></>}

                                <Dropdown.Item eventKey="2" onClick={() => { console.log({ nodes, edges, nodegraphJson }) }}><FontAwesomeIcon icon={faTerminal} />Log</Dropdown.Item>

                            </DropdownButton>
                        }
                        <Button onClick={exportFlow} size="sm" variant={isDirty ? "success" : "outline-secondary"}> <FontAwesomeIcon icon={faFloppyDisk} /> {isDirty ? " Save changes" : " Saved"}</Button>
                        <Button onClick={loadFlow} size="sm" variant="secondary"> <FontAwesomeIcon icon={faFileArrowDown} /> Load</Button>
                        <AddNodeUIPanel />
                        <Button
                            size="sm"
                            variant={showMiniMap ? "secondary" : "outline-secondary"}
                            onClick={toggleMiniMap}
                        >
                            {showMiniMap ? "Hide Minimap" : "Show Minimap"}
                        </Button>

                    </Stack>
                </Panel>
            </ReactFlow>
        </LocalFileProvider>
    </div >


}


const AddNodeUIPanel = () => (
    <>
        {Object.values(nodeDefinitions).map((nodeDef) => (
            <AddNodeDefinithionButton
                key={nodeDef.type}
                nodeDef={nodeDef}
            />
        ))}
    </>
);

interface AddNodeDefinitionButtonProps {
    nodeDef: NodeDefinitionMetadata;
}

export const AddNodeDefinithionButton = ({ nodeDef }: AddNodeDefinitionButtonProps) => {
    const { addNode } = useNodeGraphApi();

    return (
        <Button
            size="sm"
            variant="warning"
            onClick={() => { addNode(nodeDef.type as NodeType) }}
            onDragStart={(e) => { e.dataTransfer.setData("addNode", nodeDef.type); }}
            draggable={true}
        >
            <FontAwesomeIcon icon={nodeDef.icon} /> {nodeDef.displayName}
        </Button>
    );
};

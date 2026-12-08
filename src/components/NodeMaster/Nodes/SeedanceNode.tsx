import { memo, useMemo, useState } from "react";
import { type Node, type NodeProps } from "@xyflow/react";
import { Button, Stack } from "react-bootstrap";
import SimpleSelect from "../../Atomic/SimpleSelect";
import LoadingSpinner from "../../Atomic/LoadingSpinner";
import { Project } from "../../../classes/fileSystem/Project";
import { LocalImage } from "../../../classes/fileSystem/LocalImage";
import { NamedInputHandle } from "../Atomic/NamedInput";
import { useNodeGraphApi } from "../nodeGraphApi";
import { Shot } from "../../../classes/Shot";
import { ai_providers } from "../../../classes/AiProviders/AI_provider";
import { LocalVideo } from "../../../classes/fileSystem/LocalVideo";
import { SeedanceAI } from "../../../classes/AiProviders/Providers/Byteplus";
import { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import { useLocalFile } from "../Context/LocalFileContext";
import { TasksJson } from "../../../classes/Task";
import type { LocalJson } from "../../../classes/fileSystem/LocalJson";
import type { NodeDefinition } from "../NodeDefinition/NodeDefinition";
import { faFish } from "@fortawesome/free-solid-svg-icons";
import { SimpleNumberInput } from "../../Atomic/NumberINput";


export type SeedanceNodeModelData = {
    resolution?: string;
    duration?: string;
    ratio?: string;
    model?: string;
    sound?: boolean;
    draft?: boolean;
    seed?: number;
};

export type SeedanceNodeType = Node<SeedanceNodeModelData, "seedanceNode">;

export const SeedanceNode = memo(
    ({ id, data, selected }: NodeProps<SeedanceNodeType>) => {

        const [loading, setLoading] = useState(false);

        const nodegraph_api = useNodeGraphApi();

        const { local_file } = useLocalFile();
        const localTasksJson = useMemo(() => { return new TasksJson(local_file as LocalJson); }, [local_file]);

        const handleClick = async () => {
            setLoading(true);
            try {
                // Get Shot
                const in0 = nodegraph_api.getInputNodes(id, "shot")[0];
                const project = Project.getProject();
                const shot = project.getByAbsPath(in0?.data?.path as string);
                //if (!(shot instanceof Shot)) { throw new Error("Missing required input: SHOT"); }
                const tasksJson = (shot instanceof Shot) ? shot.tasksJson : localTasksJson;

                // Get Prompt
                const prompt_node = nodegraph_api.getInputNodes(id, "prompt")[0]
                let prompt = ""
                if (prompt_node) if (prompt_node.type! == "textNode") prompt = prompt_node.data.text as string ?? ""


                //Get Images
                const first_frame_node = nodegraph_api.getInputNodes(id, "first_frame")[0]
                const last_frame_node = nodegraph_api.getInputNodes(id, "last_frame")[0]
                const first_frame = project.getByAbsPath((first_frame_node?.data?.path as string) ?? "", LocalImage)
                const last_frame = project.getByAbsPath((last_frame_node?.data?.path as string) ?? "", LocalImage)

                // GET MERGE INPUTS
                const references = [];
                const id_refs = nodegraph_api.getInputNodes(id, "refs")[0];
                if (id_refs) {
                    const merged_nodes = nodegraph_api.getInputNodes(id_refs.id);
                    for (const ref_node of merged_nodes) {
                        const reference_file = project.getByAbsPath((ref_node?.data?.path as string) ?? "")
                        if (reference_file) references.push(reference_file);
                    }
                }


                // Create Seedance Content
                const content = []
                if (prompt) content.push(SeedanceAI.textMsg(prompt))
                if (first_frame) content.push(
                    await SeedanceAI.imgMsg(
                        first_frame,
                        'first_frame'
                    )
                )
                if (last_frame) content.push(
                    await SeedanceAI.imgMsg(
                        last_frame,
                        "last_frame"
                    )
                )

                // Gather Refereces
                let has_video = false;
                for (const reference of references) {
                    // Image Refs
                    if (reference instanceof LocalImage) {
                        content.push(
                            await SeedanceAI.imgMsg(
                                reference,
                                "reference_image"
                            )
                        )
                    }
                    // Video Refs
                    if (reference instanceof LocalVideo) {
                        const webUrl = await reference.getWebUrl();
                        content.push(SeedanceAI.videoMsg(webUrl));
                        has_video = true;
                    }
                    // Audio Refs
                    if (reference instanceof LocalAudio) {
                        const base64 = await reference.getBase64();
                        const msg = SeedanceAI.audioMsg(
                            `data:${base64.mime};base64,${base64.rawBase64}`,
                        );
                        content.push(msg);
                    }
                }

                // Generate Video
                console.log(`[Sedance NODE] generate Video`);
                const result = await SeedanceAI.generateVideo({
                    content,
                    generate_audio: data.sound ?? false,
                    resolution: data.resolution,
                    duration: data.duration ? Number(data.duration) : undefined,
                    ratio: data.ratio ?? SeedanceAI.options.video.ration.adaptive,
                    model: data.model ? data.model : undefined,
                    draft: data.draft ?? false,
                    seed: data.seed ?? -1,
                });

                if (!result) return;
                console.log(`[Sedance NODE] response recieved, add Task`);
                //const task = 
                tasksJson!.addTask(result.id, {
                    provider: ai_providers.BD,
                    geninfo: {
                        generate_audio: data.sound ?? false,
                        resolution: data.resolution,
                        duration: data.duration ? Number(data.duration) : undefined,
                        ratio: data.ratio ?? SeedanceAI.options.video.ration.adaptive,
                        model: data.model ? data.model : undefined,
                        draft: data.draft ?? false,
                        seed: data.seed ?? -1,
                        has_video,
                    }
                })
            } finally {
                setLoading(false);
            }
        };


        return (
            <div
                style={{
                    background: "#111",
                    color: "white",
                    border: selected ? "2px solid #4da3ff" : "1px solid #333",
                    borderRadius: 12,
                    padding: 12,
                    minWidth: 240,
                    position: "relative",
                    boxShadow: loading
                        ? "0 0 12px 2px rgba(0, 255, 100, 0.7)"
                        : "none",
                }}
            >

                <div style={{ fontSize: 12, marginBottom: 8, opacity: 0.7 }}>
                    Seedance
                </div>

                <div className="nodrag">
                    <div style={{
                        position: "absolute",
                        top: 10,
                        right: 15,
                    }}>
                        <LoadingSpinner isLoading={loading} />
                    </div>

                    <Stack>
                        <SimpleSelect
                            label="model"
                            value={data.model ?? SeedanceAI.options.video.models["seed_2.0"]}
                            options={Object.values(SeedanceAI.options.video.models)}
                            onChange={(val: string) => {
                                nodegraph_api.setNodeData(id, {
                                    ...nodegraph_api.getNodeData(id),
                                    ...{ model: val }
                                });
                            }}
                        />

                        {/** Resolution */}
                        <SimpleSelect
                            label="resolution"
                            value={data.resolution ?? SeedanceAI.options.video.resolution.default}
                            options={Object.values(SeedanceAI.options.video.resolution)}
                            onChange={(val: string) => {
                                nodegraph_api.setNodeData(id, {
                                    ...nodegraph_api.getNodeData(id),
                                    ...{ resolution: val }
                                });
                            }}
                        />

                        <SimpleSelect
                            label="duration"
                            value={data.duration ?? SeedanceAI.options.video.duration.default}
                            options={Object.values(SeedanceAI.options.video.duration)}
                            onChange={(val: string) => {
                                nodegraph_api.setNodeData(id, {
                                    ...nodegraph_api.getNodeData(id),
                                    ...{ duration: val }
                                });
                            }}
                        />


                        <SimpleSelect
                            label="ratio"
                            value={data.ratio ?? SeedanceAI.options.video.ration.adaptive}
                            options={Object.values(SeedanceAI.options.video.ration)}
                            onChange={(val: string) => {
                                nodegraph_api.setNodeData(id, {
                                    ...nodegraph_api.getNodeData(id),
                                    ...{ ratio: val }
                                });
                            }}
                        />

                        <SimpleSelect
                            label="sound"
                            value={data.sound ? "on" : "off"}
                            options={["on", "off"]}
                            onChange={(val: string) => {
                                nodegraph_api.setNodeData(id, {
                                    ...nodegraph_api.getNodeData(id),
                                    ...{ sound: val == "on" }
                                });
                            }}
                        />

                        <Button size="sm" variant={data.draft ? "warning" : "outline-secondary"}
                            onClick={() => {
                                nodegraph_api.setNodeData(id, (d) => ({ draft: !d.draft, }))
                            }}>
                            {(data.draft ?? false) ? "Draft:ON" : "Draft:OFF"}
                        </Button>

                        <SimpleNumberInput
                            label="seed"
                            value={data.seed ?? -1}
                            onChange={(val: number) => {
                                nodegraph_api.setNodeData(id, {
                                    ...nodegraph_api.getNodeData(id),
                                    ...{ seed: val }
                                });
                            }}
                        />

                    </Stack>


                    <Button size="sm" onClick={handleClick} className="nodrag" variant="success">
                        Generate
                    </Button>

                    <NamedInputHandle id={"shot"} index={0} />
                    <NamedInputHandle id={"prompt"} index={1} />
                    <NamedInputHandle id={"first_frame"} index={2} />
                    <NamedInputHandle id={"last_frame"} index={3} />
                    <NamedInputHandle id={"refs"} index={4} />

                </div >
            </div >
        );
    }
);

SeedanceNode.displayName = "SeedanceNode";




export const SeedanceNodeDefinition: NodeDefinition<SeedanceNodeModelData, "seedanceNode", any> = {
    type: "seedanceNode",
    icon: faFish,
    displayName: "Seedance",

    component: SeedanceNode,

    defaultData: {
    },

    getNodeOutputData: ({ node, outputId }) => {
        console.log("GET", node, outputId);
        return null
    },
};

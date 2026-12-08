import { memo, useState } from "react";
import { type Node, type NodeProps } from "@xyflow/react";
import { Button, Stack } from "react-bootstrap";
import SimpleSelect from "../../Atomic/SimpleSelect";
import { GoogleAI } from "../../../classes/AiProviders/Providers/GoogleAI";
import LoadingSpinner from "../../Atomic/LoadingSpinner";
import { NamedInputHandle, NamedOutputHandle } from "../Atomic/NamedInput";
import { useLocalFile } from "../Context/LocalFileContext";
import { useNodeGraphApi } from "../nodeGraphApi";
import type { NodeDefinition } from "../NodeDefinition/NodeDefinition";
import { faBook } from "@fortawesome/free-solid-svg-icons";
import { AI, AllImageModels, AllTextModels } from "../../../classes/AiProviders/AI_Generic";

export type nb_GoogleTextModelData = {
    model?: string;
    img_model?: string;
    gen_image?: boolean;
    resolution?: string;
    aspect_ratio?: string;
};

export type nb_GoogleTextModelType = Node<nb_GoogleTextModelData, "googleAiNode">;

export const nb_GoogleAI = memo(
    ({ id, data, selected }: NodeProps<nb_GoogleTextModelType>) => {
        const nodegraph_api = useNodeGraphApi();
        const { local_file } = useLocalFile();
        const [loading, setLoading] = useState(false);

        const incomingCount = nodegraph_api.useDynamicInputHandles(id);


        const handleClick = async () => {
            setLoading(true);
            try {
                const model = data.gen_image ? data.img_model : data.model;
                const resolution = data.resolution;
                const aspect_ratio = data.aspect_ratio;

                //const msg_packs_messages = await nodegraph_api.gatherInputMessages(id);
                //const msg_packs = nodegraph_api.iterateMessagePacks(msg_packs_messages);

                const multi_in_data = nodegraph_api.multiIn2Data(id).flat(1);
                const msg_packs = nodegraph_api.iterateMessagePacks(multi_in_data);

                console.log("Messages", msg_packs);

                // Send All messages in parralel                 
                await Promise.all(
                    msg_packs.map(async (messages, index) => {
                        const res = await AI.sendMessages(messages, model, aspect_ratio, resolution,data.gen_image);
                        //const res = await GoogleAI.sendMessages(messages, model, aspect_ratio, resolution);
                        await nodegraph_api.saveAiTextImageResponse(id, res, local_file, index);
                        return res;
                    })
                );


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
                    Google AI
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

                        <Stack direction="horizontal" gap={1}>
                            <Button size="sm" variant="warning"
                                onClick={() => {
                                    nodegraph_api.setNodeData(id, (d) => ({
                                        gen_image: !d.gen_image,
                                    }));
                                }}>
                                {(data.gen_image ?? false) ? "Img" : "Text"}
                            </Button>

                            {(data.gen_image ?? false) ?
                                <>
                                    <SimpleSelect
                                        //value={data.img_model ?? Object.values(GoogleAI.options.img_models)[0]}
                                        //options={[...Object.values(GoogleAI.options.img_models)]}
                                        value={data.img_model ?? AllImageModels[0]}
                                        options={[...AllImageModels]}
                                        onChange={(val: string) => {
                                            nodegraph_api.setNodeData(id, () => ({ img_model: val, }));
                                        }}
                                    />
                                </>
                                :
                                <>
                                    <SimpleSelect
                                        //value={data.model ?? Object.values(GoogleAI.options.text_models)[0]}
                                        //options={[...Object.values(GoogleAI.options.text_models)]}
                                        value={data.model ?? AllTextModels[0]}
                                        options={[...AllTextModels]}
                                        onChange={(val: string) => {
                                            nodegraph_api.setNodeData(id, () => ({
                                                model: val,
                                            }));
                                        }}
                                    />
                                </>
                            }


                        </Stack>

                        {(data.gen_image ?? false) ?
                            <>
                                <SimpleSelect
                                    label="Aspect"
                                    value={data.aspect_ratio ?? GoogleAI.options.aspect_ratios.none}
                                    options={[
                                        ...Object.values(GoogleAI.options.aspect_ratios)
                                    ]}
                                    onChange={(val: string) => {
                                        nodegraph_api.setNodeData(id, () => ({ aspect_ratio: val, }));
                                    }}
                                />

                                <SimpleSelect
                                    label="Resolution"
                                    value={data.resolution ?? GoogleAI.options.resolution.none}
                                    options={[
                                        ...Object.values(GoogleAI.options.resolution)
                                    ]}
                                    onChange={(val: string) => {
                                        nodegraph_api.setNodeData(id, () => ({ resolution: val, }));
                                    }}
                                />
                            </>
                            :
                            <>

                            </>
                        }

                        <Button size="sm" onClick={handleClick} className="nodrag" variant="success">
                            Generate
                        </Button>
                    </Stack>

                </div>

                {/* OUTPUT HANDLE */}
                <NamedOutputHandle id="out_text" />
                <NamedOutputHandle id="out_image" index={1} />
                {/* Multi INPUT HANDLE */}
                {Array.from({ length: incomingCount + 1 }).map((_, index) => (
                    <NamedInputHandle id={`input_${index}`} index={index} key={index} />
                ))}

            </div >
        );
    }
);

nb_GoogleAI.displayName = "ButtonNode";



export const GoogleNodeDefinition: NodeDefinition<nb_GoogleTextModelData, "googleAiNode", any> = {
    type: "googleAiNode",
    icon: faBook,
    displayName: "Google",

    component: nb_GoogleAI,

    defaultData: {

    },

    getNodeOutputData: ({ node, outputId }) => {
        console.log("GET", node, outputId);
        return null
    },
};


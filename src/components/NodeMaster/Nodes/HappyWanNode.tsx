import { memo, useState } from "react";
import type { Node, NodeProps } from "@xyflow/react";
import { Button, Stack } from "react-bootstrap";
import { faFilm } from "@fortawesome/free-solid-svg-icons";
import { HappyWan } from "../../../classes/AiProviders/Providers/HappyWan";
import { Project } from "../../../classes/fileSystem/Project";
import { LocalImage } from "../../../classes/fileSystem/LocalImage";
import SimpleSelect from "../../Atomic/SimpleSelect";
import { NamedInputHandle } from "../Atomic/NamedInput";
import { useLocalFile } from "../Context/LocalFileContext";
import { useNodeGraphApi } from "../nodeGraphApi";
import type { NodeDefinition } from "../NodeDefinition/NodeDefinition";

const defaults = { resolution: "720P", ratio: "16:9", duration: "5" };
type Data = typeof defaults;
const options = {
    resolution: ["480P", "720P", "1080P"],
    ratio: ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9", "adaptive"],
    duration: Array.from({ length: 44 }, (_, i) => String(i + 2)),
};

export const HappyWanNode = memo(({ id, data, selected }: NodeProps<Node<Data, "happyWanNode">>) => {
    const api = useNodeGraphApi();
    const { tasks_json } = useLocalFile();
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const set = (key: keyof Data, value: string) => api.setNodeData(id, { ...data, [key]: value });

    async function generate() {
        setLoading(true);
        setMessage("");
        try {
            const project = Project.getProject();
            const prompt = api.in2Data(id, "prompt");
            if (typeof prompt !== "string" || !prompt.trim()) throw new Error("Connect a non-empty prompt.");
            const media = [];
            for (const type of ["first_frame", "last_frame"] as const) {
                if (!api.getInputNodes(id, type).length) continue;
                const image = api.in2Data(id, type);
                if (!(image instanceof LocalImage)) throw new Error("Connect an image to " + type);
                media.push({ type, url: await image.uploadToR2() });
            }
            if (Project.getProject() !== project) throw new Error("Project changed during upload.");
            const task = await HappyWan.generateVideo(tasks_json, prompt, {
                resolution: data.resolution, ratio: data.ratio, duration: Number(data.duration),
            }, media);
            if (task) setMessage("Submitted - " + task.id);
        } catch (error) {
            setMessage(error instanceof Error && error.name === "TimeoutError"
                ? "Request timed out. Check tasks before resubmitting." : String(error));
        } finally {
            setLoading(false);
        }
    }

    return <div style={{ background: "#111", color: "white", border: selected ? "2px solid #4da3ff" : "1px solid #333",
        borderRadius: 12, padding: 12, width: 280, position: "relative" }}>
        <Stack gap={2}>
            <strong>HappyWan</strong>
            <div className="nodrag">
                {(Object.keys(options) as (keyof typeof options)[]).map(key =>
                    <SimpleSelect key={key} label={key} value={data[key]} options={options[key]}
                        onChange={(value: string) => set(key, value)} />)}
            </div>
            <Button className="nodrag" size="sm" variant="success" disabled={loading} onClick={generate}>
                {loading ? "Submitting…" : "Generate"}
            </Button>
            {message && <small className="text-break nodrag" role="status">{message}</small>}
        </Stack>
        {["prompt", "first_frame", "last_frame"].map((key, index) =>
            <NamedInputHandle key={key} id={key} index={index} />)}
    </div>;
});

export const HappyWanNodeDefinition: NodeDefinition<Data, "happyWanNode", null> = {
    type: "happyWanNode",
    icon: faFilm,
    displayName: "HappyWan",
    component: HappyWanNode,
    defaultData: defaults,
    getNodeOutputData: () => null,
};

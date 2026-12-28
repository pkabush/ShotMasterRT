import { useState } from "react";
import { observer } from "mobx-react-lite";
import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { faMicrophone } from "@fortawesome/free-solid-svg-icons";
import { Project } from "../../../classes/fileSystem/Project";
import type { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import { getVoiceOverLines, type ScriptLine } from "../../ContentViews/ScriptView/Voiceover/voiceLines";
import AudioTextPreview from "../../ContentViews/ScriptView/Voiceover/AudioTextPreview";
import type { NodeDefinition } from "../NodeDefinition/NodeDefinition";

type Data = { scene: string };
const type = "voiceDubLineSelector";
const title = "Voice Dub Line Selector";

const LineRow = observer(({ line, index, takes }: {
    line: ScriptLine;
    index: number;
    takes: LocalAudio[];
}) => {
    const [path, setPath] = useState("");
    const preferred = takes.find(take =>
        Number(take.name_no_extension.split("_v").pop()) === (line.version ?? 1));
    const audio = takes.find(take => take.path === path) ?? preferred ?? takes[0];

    return (
        <tr>
            <td
                draggable={!!audio}
                style={{ cursor: audio ? "grab" : "default", overflowWrap: "anywhere" }}
                onDragStart={event => {
                    if (audio) event.dataTransfer.setData("LocalFilePath", audio.path);
                }}
            >
                <div style={{ whiteSpace: "pre-wrap" }}>
                    <span className="text-secondary me-2">{index + 1}.</span>{line.line}
                </div>
            </td>
            <td className="text-info fw-bold" style={{ overflowWrap: "anywhere" }}>{line.character}</td>
            <td>
                <div className="d-flex flex-wrap gap-2 align-items-center">
                    {takes.map(take => (
                        <span key={take.path} draggable title={take.name}
                            className={take === audio ? "border-bottom border-info" : undefined}
                            onDragStart={event => event.dataTransfer.setData("LocalFilePath", take.path)}>
                            <AudioTextPreview localAudio={take}
                                label={`v${take.name_no_extension.split("_v").pop()}${take === preferred ? " ✓" : ""}`}
                                onPlay={() => setPath(take.path)} />
                        </span>
                    ))}
                    {!audio && <span className="text-secondary">No recording</span>}
                </div>
            </td>
        </tr>
    );
});

const Selector = observer(({ id, data, selected }: NodeProps<Node<Data, typeof type>>) => {
    const { updateNodeData } = useReactFlow();
    const { groupedLines, getAudioLines } = getVoiceOverLines(Project.getProject());
    const scenes = Object.keys(groupedLines);
    const scene = scenes.includes(data.scene) ? data.scene : scenes[0];
    const sceneIndex = scenes.indexOf(scene);
    const lines = groupedLines[scene] ?? [];

    return (
        <section className="bg-dark text-light border rounded shadow"
            style={{ width: 740, fontSize: 13, outline: selected ? "2px solid #81b5ff" : undefined }}>
            <header className="px-3 py-2 fw-bold">{title}</header>
            <div className="nodrag nopan px-2 pb-2">
                {scenes.length ? <>
                    <div className="d-flex align-items-center gap-2 mb-2">
                        <select className="form-select form-select-sm" aria-label="VoiceOver scene"
                            value={scene} onChange={event => updateNodeData(id, { scene: event.target.value })}>
                            {scenes.map(name => <option key={name}>{name}</option>)}
                        </select>
                        <span className="text-nowrap">{lines.length} lines</span>
                    </div>
                    <table className="table table-dark table-striped align-middle mb-0" style={{ tableLayout: "fixed" }}>
                        <thead>
                            <tr>
                                <th>Line · Drag to canvas</th>
                                <th style={{ width: "21%" }}>Character</th>
                                <th style={{ width: "26%" }}>Recording</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lines.map((line, index) => (
                                <LineRow key={JSON.stringify([scene, index, line.version])}
                                    line={line} index={index} takes={getAudioLines(sceneIndex, index)} />
                            ))}
                        </tbody>
                    </table>
                </> : <div className="p-2">No lines found. Add dialogue in VoiceOver first.</div>}
            </div>
        </section>
    );
});

export const VoiceDubLineSelector: NodeDefinition<Data, typeof type, null> = {
    type,
    icon: faMicrophone,
    displayName: title,
    component: Selector,
    defaultData: { scene: "" },
};

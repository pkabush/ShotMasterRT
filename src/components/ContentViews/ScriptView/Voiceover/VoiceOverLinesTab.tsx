import { observer } from "mobx-react-lite";
import { Button } from "react-bootstrap";
import type { ProjectProps } from "../../../PropsGeneric";
import { LocalAudio } from "../../../../classes/fileSystem/LocalAudio";
import { SeedanceAI } from "../../../../classes/AiProviders/Providers/Byteplus";
import SettingsButton from "../../../Atomic/SettingsButton";
import { faPause, faPlay } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRef, useState } from "react";
import { AI } from "../../../../classes/AiProviders/AI_Generic";
import { WorkflowTextModelSelect } from "../../../../classes/AiProviders/AI_Generic_Components";
import EditableJsonTextField from "../../../MediaComponents/LocalJson/EditableJsonTextField";
import { LocalAudioComponent } from "../../../MediaComponents/MediaGalleryAudio";
import { WorkflowTextField } from "../../../MediaComponents/LocalJson/WorkflowOptionSelect";
import EditableText from "./EditableText";
import { getCharacterSample } from "./VoiceOverCharactersTab";
import AudioTextPreview from "./AudioTextPreview";
import AudioLineVersionContextMenu from "./AudioLineVersionContextMenuProps";


export interface ScriptLine {
    scene: string;
    character: string;
    line: string;
    emotion: string;
    generation_prompt: string;
    version?: number;
}

const wf_name = "script_extract_lines";
const wf_lines = `${wf_name}/lines_json`;


export const VoiceOverLinesTab: React.FC<ProjectProps> = observer(({ project }) => {

    const rawLines = project.projinfo?.getField(wf_lines);

    const lines: ScriptLine[] = (() => {
        try {
            if (!rawLines) return [];
            const parsed = JSON.parse(rawLines);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error("Invalid wf_lines JSON", e);
            return [];
        }
    })();

    const groupedLines = lines.reduce<Record<string, ScriptLine[]>>(
        (groups, item) => {
            const scene = item.scene || "Unknown Scene";
            if (!groups[scene]) groups[scene] = [];
            groups[scene].push(item);
            return groups;
        },
        {}
    );

    const handleGenerateLine = async (
        item: ScriptLine,
        sceneIndex: number,
        lineIndex: number
    ) => {
        const existingFiles = project.voiceoverLocalFolder
            ?.getType(LocalAudio)
            .map(audio => audio.name_no_extension) ?? [];

        const prefix =
            `SC_${String(sceneIndex + 1).padStart(3, "0")}` +
            `_LINE_${String(lineIndex + 1).padStart(3, "0")}_v`;

        const versions = existingFiles
            .filter(name => name.startsWith(prefix))
            .map(name => Number(name.substring(prefix.length)))
            .filter(Number.isFinite);

        const version = Math.max(0, ...versions) + 1;

        const filename =
            `SC_${String(sceneIndex + 1).padStart(3, "0")}` +
            `_LINE_${String(lineIndex + 1).padStart(3, "0")}` +
            `_v${String(version).padStart(3, "0")}`;

        const characterSample = getCharacterSample(item.character);



        const result = await SeedanceAI.generateAudio(
            characterSample ?
                {
                    text: `${item.generation_prompt}

Use @Audio1 as reference for characters voice.                   
                    
                    `,
                    audios: [await characterSample.uploadToR2()]

                }
                :
                {
                    text: item.generation_prompt,
                }

        );

        const audio = result.raw.content.audios[0];

        if (audio) {
            await project.voiceoverLocalFolder!.downloadFromUrl(
                audio.r2url,
                filename
            );
        }
    };

    const getAudioLines = (
        sceneIndex: number,
        lineIndex: number
    ): LocalAudio[] => {
        const prefix =
            `SC_${String(sceneIndex + 1).padStart(3, "0")}` +
            `_LINE_${String(lineIndex + 1).padStart(3, "0")}_v`;

        return (
            project.voiceoverLocalFolder
                ?.getType(LocalAudio)
                .filter(audio => audio.name_no_extension.startsWith(prefix)) ?? []
        ).sort((a, b) => {
            const versionA = Number(a.name_no_extension.split("_v").pop());
            const versionB = Number(b.name_no_extension.split("_v").pop());
            return versionA - versionB;
        });
    };

    const updateLineData = async (
        lineIndex: number,
        fieldName: keyof ScriptLine,
        newValue: ScriptLine[keyof ScriptLine]
    ) => {
        const updatedLines = [...lines];

        updatedLines[lineIndex] = {
            ...updatedLines[lineIndex],
            [fieldName]: newValue,
        };

        await project.projinfo!.updateField(
            wf_lines,
            JSON.stringify(updatedLines, null, 2)
        );
    };

    const [generationProgress, setGenerationProgress] = useState({
        completed: 0,
        total: 0,
        running: false,
    });


    const generateAll = async () => {
        const concurrency = 5;

        // Preserve original scene and line indices for filenames.
        const tasks = Object.entries(groupedLines).flatMap(
            ([_, sceneLines], sceneIndex) =>
                sceneLines.map((item, lineIndex) => ({
                    item,
                    sceneIndex,
                    lineIndex,
                }))
        );

        let currentIndex = 0;

        setGenerationProgress({
            completed: 0,
            total: tasks.length,
            running: true,
        });

        const worker = async () => {
            while (currentIndex < tasks.length) {
                const index = currentIndex++;
                const { item, sceneIndex, lineIndex } = tasks[index];

                try {
                    await handleGenerateLine(
                        item,
                        sceneIndex,
                        lineIndex
                    );
                } catch (error) {
                    console.error(
                        `Failed to generate line ${lineIndex + 1} in scene ${sceneIndex + 1}`,
                        error
                    );
                } finally {
                    setGenerationProgress(prev => ({
                        ...prev,
                        completed: prev.completed + 1,
                    }));
                }
            }
        };

        try {
            await Promise.all(
                Array.from(
                    { length: Math.min(concurrency, tasks.length) },
                    () => worker()
                )
            );
        } finally {
            setGenerationProgress(prev => ({
                ...prev,
                running: false,
            }));
        }
    };


    return (
        <>
            <SettingsButton
                buttons={
                    <>
                        <Button
                            size="sm"
                            variant="outline-success"
                            onClick={async () => {
                                const workflow = project.workflows[wf_name];
                                const script = project.script?.text;

                                const prompt = `
${workflow.prompt ?? ""}

${script}
`;

                                const result = await AI.GenerateText({
                                    prompt,
                                    model: workflow.model!,
                                });

                                await project.projinfo!.updateField(
                                    wf_lines,
                                    result
                                );
                            }}
                        >
                            Extract Lines from script
                        </Button>

                        <WorkflowTextModelSelect workflowName={wf_name} />
                    </>
                }
                content={
                    <>
                        <WorkflowTextField
                            workflowName={wf_name}
                            optionName="prompt"
                        />

                        <EditableJsonTextField
                            localJson={project.projinfo}
                            field={wf_lines}
                        />
                    </>
                }
            />

            <div style={{ marginTop: 20 }}>

                <div className="d-flex align-items-center gap-3 mb-4">
                    <Button
                        size="sm"
                        variant="outline-success"
                        disabled={generationProgress.running || lines.length === 0}
                        onClick={generateAll}
                    >
                        {generationProgress.running
                            ? `Generating ${generationProgress.completed}/${generationProgress.total}`
                            : "Generate All"}
                    </Button>

                    {generationProgress.total > 0 && (
                        <div style={{ minWidth: 200, maxWidth: 350, flex: 1 }}>
                            <div
                                className="progress"
                                style={{ height: 8 }}
                            >
                                <div
                                    className="progress-bar bg-success"
                                    role="progressbar"
                                    style={{
                                        width: `${(generationProgress.completed /
                                            generationProgress.total) * 100
                                            }%`,
                                    }}
                                />
                            </div>

                            <small className="text-muted">
                                {generationProgress.completed} / {generationProgress.total} completed
                                {generationProgress.running && " · Max 5 concurrent"}
                            </small>
                        </div>
                    )}
                </div>


                {Object.entries(groupedLines).map(([scene, sceneLines], sceneIndex) => (
                    <div key={scene} style={{ marginBottom: 35 }}>
                        <h4 className="mb-3 p-3 bg-dark text-white rounded">
                            {scene}
                            <span className="ms-2 badge bg-secondary">
                                {sceneLines.length} lines
                            </span>
                        </h4>

                        <div style={{ overflowX: "auto" }}>
                            <table className="table table-dark table-striped table-bordered">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Ver</th>
                                        <th>Character</th>
                                        <th>Line</th>
                                        <th>Generation Prompt</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {sceneLines.map((item, index) => {
                                        const audios = getAudioLines(sceneIndex, index);

                                        return (
                                            <tr>
                                                <td>{index + 1}</td>

                                                <td style={{
                                                    minWidth: 100,
                                                    textAlign: "center",
                                                }}>
                                                    {audios.length > 0 ? (
                                                        <div className="d-flex flex-row flex-wrap align-items-center gap-2">
                                                            {audios.map(audio => {
                                                                const version = Number(
                                                                    audio.name_no_extension.split("_v").pop()
                                                                );

                                                                const isSelected = version === (item.version ?? 1);

                                                                return (
                                                                    <AudioLineVersionContextMenu
                                                                        key={audio.name_no_extension}
                                                                        localAudio={audio}
                                                                        onSelect={() => {
                                                                            void updateLineData(
                                                                                lines.indexOf(item),
                                                                                "version",
                                                                                version
                                                                            );
                                                                        }}
                                                                        onDelete={() => {
                                                                            audio.delete();
                                                                        }}
                                                                    >
                                                                        <span>
                                                                            <AudioTextPreview
                                                                                localAudio={audio}
                                                                                label={`v${String(version).padStart(3, "0")}${isSelected ? " ✓" : ""}`}
                                                                            />
                                                                        </span>
                                                                    </AudioLineVersionContextMenu>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted"></span>
                                                    )}
                                                </td>

                                                <td style={{ minWidth: 120 }}>
                                                    {(() => {
                                                        const characterSample = getCharacterSample(item.character);

                                                        return characterSample ? (
                                                            <AudioTextPreview
                                                                localAudio={characterSample}
                                                                label={item.character}
                                                            />
                                                        ) : (
                                                            <span>{item.character}</span>
                                                        );
                                                    })()}
                                                </td>

                                                <td style={{
                                                    minWidth: 300,
                                                    whiteSpace: "pre-wrap",
                                                }}>
                                                    <EditableText
                                                        value={item.line}
                                                        multiline
                                                        onSave={value => updateLineData(lines.indexOf(item), "line", value)}
                                                    />
                                                </td>

                                                <td style={{
                                                    minWidth: 300,
                                                    whiteSpace: "pre-wrap",
                                                }}>
                                                    <EditableText
                                                        value={item.generation_prompt}
                                                        multiline
                                                        onSave={value => updateLineData(lines.indexOf(item), "generation_prompt", value)}
                                                    />
                                                </td>

                                                <td>
                                                    <Button
                                                        size="sm"
                                                        variant="outline-success"
                                                        onClick={() =>
                                                            handleGenerateLine(
                                                                item,
                                                                sceneIndex,
                                                                index
                                                            )
                                                        }
                                                    >
                                                        Generate
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
});

interface LinePreviewAudioButtonProps {
    localAudio: LocalAudio;
}

export const LinePreviewAudioButton = observer<LinePreviewAudioButtonProps>(
    ({ localAudio }) => {
        const audioRef = useRef<HTMLAudioElement>(null);
        const [playing, setPlaying] = useState(false);

        const handlePause = () => {
            const audio = audioRef.current;
            if (!audio) return;

            audio.currentTime = 0;
            setPlaying(false);
        };

        return (
            <div>
                <LocalAudioComponent
                    localAudio={localAudio}
                    ref={audioRef}
                    onPlay={() => setPlaying(true)}
                    onPause={handlePause}
                    onEnded={() => setPlaying(false)}
                    style={{ display: "none" }}
                />

                <Button
                    size="sm"
                    variant="outline-light"
                    onClick={() => {
                        const audio = audioRef.current;
                        if (!audio) return;

                        if (audio.paused) {
                            void audio.play();
                        } else {
                            audio.pause();
                        }
                    }}
                >
                    <FontAwesomeIcon icon={playing ? faPause : faPlay} />
                </Button>
            </div>
        );
    }
);
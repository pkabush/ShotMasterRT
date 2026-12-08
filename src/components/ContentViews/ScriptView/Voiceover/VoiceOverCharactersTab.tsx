
import { observer } from "mobx-react-lite";
import { Button } from "react-bootstrap";
import type { ProjectProps } from "../../../PropsGeneric";
import type { ScriptLine } from "../VoiceoverView";
import { AI } from "../../../../classes/AiProviders/AI_Generic";
import { SeedanceAI } from "../../../../classes/AiProviders/Providers/Byteplus";
import { LocalAudio } from "../../../../classes/fileSystem/LocalAudio";
import SettingsButton from "../../../Atomic/SettingsButton";
import { WorkflowTextModelSelect } from "../../../../classes/AiProviders/AI_Generic_Components";
import { WorkflowTextField } from "../../../MediaComponents/LocalJson/WorkflowOptionSelect";
import EditableJsonTextField from "../../../MediaComponents/LocalJson/EditableJsonTextField";
import { Project } from "../../../../classes/fileSystem/Project";
import AudioLineVersionContextMenu from "./AudioLineVersionContextMenuProps";
import AudioTextPreview from "./AudioTextPreview";
import EditableText from "./EditableText";
import { useState } from "react";

export interface CharacterDescription {
    character: string;
    voice: string;
    look: string;
    version?: number;
}

const wf_name = "generate_character_descriptions";
const wf_characters = `${wf_name}/characters_json`;
const wf_lines = "script_extract_lines/lines_json";

const wf_genSample_name = "generate_character_samples";

export const VoiceOverCharactersTab: React.FC<ProjectProps> = observer(({ project }) => {

    const parseJson = <T,>(raw: string | undefined | null): T[] => {
        try {
            if (!raw) return [];

            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error("Invalid JSON", e);
            return [];
        }
    };

    const lines = parseJson<ScriptLine>(
        project.projinfo?.getField(wf_lines)
    );

    const characters = parseJson<CharacterDescription>(
        project.projinfo?.getField(wf_characters)
    );

    const uniqueCharacters = [
        ...new Set(
            lines
                .map(line => line.character?.trim())
                .filter(Boolean)
        )
    ];

    const [generationProgress, setGenerationProgress] = useState({
        completed: 0,
        total: 0,
        running: false,
    });

    const generateAll = async () => {
        const concurrency = 5;
        let currentIndex = 0;

        setGenerationProgress({
            completed: 0,
            total: uniqueCharacters.length,
            running: true,
        });

        const worker = async () => {
            while (currentIndex < uniqueCharacters.length) {
                const index = currentIndex++;
                const name = uniqueCharacters[index];

                const character = characters.find(
                    c => c.character.trim() === name
                );

                if (!character) {
                    console.warn(`No description found for ${name}`);
                    setGenerationProgress(prev => ({
                        ...prev,
                        completed: prev.completed + 1,
                    }));
                    continue;
                }

                try {
                    await handleGenerateCharacterAudio(character);
                } catch (error) {
                    console.error(
                        `Failed to generate audio for ${name}`,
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
                    { length: Math.min(concurrency, uniqueCharacters.length) },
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

    const generateDescriptions = async () => {
        const workflow = project.workflows[wf_name];

        const prompt = `
${workflow.prompt ?? ""}

Characters:
${uniqueCharacters.map(name => `- ${name}`).join("\n")}

Script:
${project.script?.text}

Return ONLY a valid JSON array in the following format:

[
    {
        "character": "Character name",
        "voice": "Detailed voice description",
        "look": "Detailed visual appearance description"
    }
]
`;

        const result = await AI.GenerateText({
            prompt,
            model: workflow.model,
        });

        await project.projinfo!.updateField(
            wf_characters,
            result
        );
    };

    const updateCharacterVersion = async (
        characterIndex: number,
        version: number
    ) => {
        const updated = [...characters];

        updated[characterIndex] = {
            ...updated[characterIndex],
            version,
        };

        await project.projinfo!.updateField(
            wf_characters,
            JSON.stringify(updated, null, 2)
        );
    };

    const getCharacterAudios = (character: string): LocalAudio[] => {
        const prefix = getCharacterAudioPrefix(character);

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

    const updateCharacterData = async (
        characterIndex: number,
        fieldName: "voice" | "look",
        newValue: string
    ) => {
        const updated = [...characters];

        updated[characterIndex] = {
            ...updated[characterIndex],
            [fieldName]: newValue,
        };

        await project.projinfo!.updateField(
            wf_characters,
            JSON.stringify(updated, null, 2)
        );
    };

    return (
        <>
            <SettingsButton
                buttons={
                    <>
                        <Button
                            size="sm"
                            variant="outline-success"
                            onClick={generateDescriptions}
                        >
                            Generate Character Descriptions
                        </Button>

                        <WorkflowTextModelSelect
                            workflowName={wf_name}
                        />
                    </>
                }
                content={
                    <>
                        <WorkflowTextField
                            workflowName={wf_name}
                            optionName="prompt"
                        />

                        <WorkflowTextField
                            workflowName={wf_genSample_name}
                            optionName="prompt"
                        />

                        <EditableJsonTextField
                            localJson={project.projinfo}
                            field={wf_characters}
                        />
                    </>
                }
            />

            <div className="mt-4">
                <h4 className="mb-3">
                    Characters
                    <span className="ms-2 badge bg-secondary">
                        {characters.length}
                    </span>

                    <Button
                        size="sm"
                        variant="outline-success"
                        disabled={generationProgress.running}
                        onClick={generateAll}
                    >
                        {generationProgress.running
                            ? `Generating ${generationProgress.completed}/${generationProgress.total}`
                            : "Generate All"}
                    </Button>

                    {generationProgress.total > 0 && (
                        <div style={{ minWidth: 160 }} className="d-inline-block ms-2">
                            <div className="progress" style={{ height: 8 }}>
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
                            </small>
                        </div>
                    )}


                </h4>

                {characters.length === 0 ? (
                    <div className="text-muted">
                        No character descriptions generated yet.
                    </div>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table className="table table-dark table-striped table-bordered align-middle">
                            <thead>
                                <tr>
                                    <th style={{ width: 200 }}>Character</th>
                                    <th style={{ minWidth: 100 }}>Ver</th>
                                    <th style={{ minWidth: 350 }}>Voice</th>
                                    <th style={{ minWidth: 450 }}>Look</th>
                                    <th style={{ width: 110 }}>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {characters.map((character, index) => {
                                    const audios = getCharacterAudios(character.character);

                                    // Use the saved version, or fall back to the latest.
                                    const selectedAudio =
                                        audios.find(audio => {
                                            const version = Number(
                                                audio.name_no_extension.split("_v").pop()
                                            );

                                            return version === character.version;
                                        }) ?? audios[audios.length - 1];

                                    const selectedVersion = selectedAudio
                                        ? Number(selectedAudio.name_no_extension.split("_v").pop())
                                        : undefined;

                                    return (
                                        <tr key={`${character.character}-${index}`}>
                                            <td className="fw-bold">
                                                {character.character}
                                            </td>

                                            {/* Audio versions */}
                                            <td>
                                                {audios.length > 0 ? (
                                                    <div className="d-flex flex-row flex-wrap align-items-center gap-2">
                                                        {audios.map(audio => {
                                                            const version = Number(
                                                                audio.name_no_extension.split("_v").pop()
                                                            );

                                                            const isSelected = version === selectedVersion;

                                                            return (
                                                                <AudioLineVersionContextMenu
                                                                    key={audio.name_no_extension}
                                                                    localAudio={audio}
                                                                    onSelect={() => {
                                                                        void updateCharacterVersion(
                                                                            index,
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
                                                    <span className="text-muted">0</span>
                                                )}
                                            </td>

                                            <td style={{ whiteSpace: "pre-wrap", minWidth: 350 }}>
                                                <EditableText
                                                    value={character.voice ?? ""}
                                                    multiline
                                                    onSave={value =>
                                                        updateCharacterData(index, "voice", value)
                                                    }
                                                />
                                            </td>

                                            <td style={{ whiteSpace: "pre-wrap", minWidth: 450 }}>
                                                <EditableText
                                                    value={character.look ?? ""}
                                                    multiline
                                                    onSave={value =>
                                                        updateCharacterData(index, "look", value)
                                                    }
                                                />
                                            </td>

                                            <td>
                                                <Button
                                                    size="sm"
                                                    variant="outline-success"
                                                    onClick={() => handleGenerateCharacterAudio(character)}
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
                )}
            </div>
        </>
    );
});


export const getCharacterSample = (characterName: string): LocalAudio | undefined => {
    const project = Project.getProject();
    const characterJson = project.projinfo?.getField(wf_characters);

    let characters: { character: string; version?: number }[] = [];

    try {
        characters = characterJson ? JSON.parse(characterJson) : [];
    } catch (error) {
        console.error("Invalid character JSON", error);
    }

    const character = characters.find(
        c => c.character?.trim().toLowerCase() ===
            characterName.trim().toLowerCase()
    );

    const safeName = characterName
        .trim()
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
        .replace(/\s+/g, "_");

    const prefix = `CHAR_${safeName}_v`;

    const audios = (
        project.voiceoverLocalFolder
            ?.getType(LocalAudio)
            .filter(audio => audio.name_no_extension.startsWith(prefix)) ?? []
    ).sort((a, b) => {
        const versionA = Number(a.name_no_extension.split("_v").pop());
        const versionB = Number(b.name_no_extension.split("_v").pop());

        return versionA - versionB;
    });

    // Prefer the explicitly selected version, if it exists.
    if (character?.version !== undefined) {
        const selectedAudio = audios.find(audio => {
            const version = Number(
                audio.name_no_extension.split("_v").pop()
            );

            return version === character.version;
        });

        if (selectedAudio) return selectedAudio;
    }

    // Otherwise use the latest available version.
    return audios[audios.length - 1];
};

const getCharacterAudioPrefix = (character: string) => {
    const safeName = character
        .trim()
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
        .replace(/\s+/g, "_");

    return `CHAR_${safeName}_v`;
};

export const handleGenerateCharacterAudio = async (
    character: CharacterDescription
) => {
    const project = Project.getProject();
    const prefix = getCharacterAudioPrefix(character.character);

    const existingFiles = project.voiceoverLocalFolder
        ?.getType(LocalAudio)
        .map(audio => audio.name_no_extension) ?? [];

    const versions = existingFiles
        .filter(name => name.startsWith(prefix))
        .map(name => Number(name.substring(prefix.length)))
        .filter(Number.isFinite);

    const version = Math.max(0, ...versions) + 1;

    const filename =
        `${prefix}${String(version).padStart(3, "0")}`;

    const workflow = project.workflows[wf_genSample_name];

    const prompt = `
${workflow.prompt ?? ""}

Character: ${character.character}

Voice description:
${character.voice}

Look description:
${character.look}
`.replaceAll("@name", character.character);

    const result = await SeedanceAI.generateAudio({
        text: prompt,
    });

    const audio = result.raw.content.audios[0];

    if (audio) {
        await project.voiceoverLocalFolder!.downloadFromUrl(
            audio.r2url,
            filename
        );
    }
};


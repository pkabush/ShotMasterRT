import type { ProjectProps } from "../../../PropsGeneric";
import { LocalAudio } from "../../../../classes/fileSystem/LocalAudio";

export interface ScriptLine {
    scene: string;
    character: string;
    line: string;
    emotion: string;
    generation_prompt: string;
    version?: number;
}

export const wf_name = "script_extract_lines";
export const wf_lines = `${wf_name}/lines_json`;


export function getVoiceOverLines(project: ProjectProps["project"]) {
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
        Object.create(null)
    );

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

    return { lines, groupedLines, getAudioLines };
}


import { useState } from "react";
import { observer } from "mobx-react-lite";
import { Button, ProgressBar, Table } from "react-bootstrap";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDownload } from "@fortawesome/free-solid-svg-icons";
import { MenuItemIcon } from "../MediaFolder/MediaFolderGallery";
import type { Shot } from "../../classes/Shot";
import { WorkflowTextModelSelect } from "../../classes/AiProviders/AI_Generic_Components";
import { LocalAudio } from "../../classes/fileSystem/LocalAudio";
import { LocalVideo } from "../../classes/fileSystem/LocalVideo";
import "./DubbingView.css";
import { LocalText } from "../../classes/fileSystem/LocalText";
import type { SceneProps } from "../PropsGeneric";
import EditableJsonTextField, { EditableJsonOptionSelect } from "../MediaComponents/LocalJson/EditableJsonTextField";
import ShotDubbingPreview, {
    dubbingWorkflow,
    useSubtitlesField,
    usesSubtitles,
    needsTranslation,
    needsDub,
    dubVideo,
    translateSub,
} from "./DubbingView/ShotDubbingPreview";
import LoadingSpinner from "../Atomic/LoadingSpinner";
import SettingsButton from "../Atomic/SettingsButton";

export const dub_language_names: Record<string, string> = {
    "zh": "Chinese",
    "en": "English",
    "ja": "Japanese",
    "ko": "Korean",
    "de": "German",
    "fr": "French",
    "pt-BR": "Portuguese (Brazil)",
    "th": "Thai",
    "id": "Indonesian",
    "vi": "Vietnamese",
    "ms": "Malay",
    "fil": "Filipino",
    "it": "Italian",
    "ru": "Russian",
    "nl": "Dutch",
    "pl": "Polish",
    "tr": "Turkish",
    "sv": "Swedish",
    "es-ES": "Spanish (Spain)",
    "es-MX": "Spanish (Mexico)",
    "ar": "Arabic",
    "pt-PT": "Portuguese (Portugal)",
    "fi": "Finnish",
    "da": "Danish",
    "no": "Norwegian",
    "cs": "Czech",
    "hu": "Hungarian",
    "el": "Greek",
    "ro": "Romanian",
    "hi": "Hindi",
};

const language_codes = Object.keys(dub_language_names);

type SummaryProps = SceneProps & {
    selectedPath?: string;
    onSelect: (path: string) => void;
};

const DubbingSummary = observer(({ scene, selectedPath, onSelect }: SummaryProps) => {
    const target = (scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru").toUpperCase();
    const showTarget = target !== "EN";
    const sub = target + " Sub";
    const dub = target + " Dub";
    const rows = scene.shots_ordered.map(shot => {
        const files = new Map<string, (LocalText | LocalAudio)[]>();
        // SceneDub saves both subtitles and audio with the sub_ prefix.
        for (const file of [...shot.getType(LocalText), ...shot.getType(LocalAudio)]) {
            const audio = file instanceof LocalAudio;
            if (!audio && !/\.(vtt|srt)$/i.test(file.name)) continue;
            const match = /^sub_([a-z]{2,3}(?:-[a-z0-9]+)*)$/i.exec(file.name_no_extension);
            if (!match) continue;
            const language = match[1].toUpperCase();
            if (audio && language === "EN") continue;
            if (language !== "EN" && language !== target) continue;
            const column = language + (audio ? " Dub" : " Sub");
            files.set(column, [...(files.get(column) ?? []), file]);
        }
        return { shot, files, hasVideo: shot.getType(LocalVideo).length > 0 };
    });

    return (
        <div className="mb-3">
            <Table bordered hover size="sm" className="dub-summary mb-0 text-center align-middle"
                style={{ width: 84 + 68 * (showTarget ? 5 : 3) }}>
                <thead className="sticky-top">
                    <tr>
                        <th scope="col" className="text-start" style={{ width: 84 }}>Episode</th>
                        <th scope="col" style={{ width: 68 }}>EN Sub</th>
                        <th scope="col" style={{ width: 68 }}>Video</th>
                        {showTarget && <th scope="col">{sub}</th>}
                        <th scope="col" style={{ width: 68 }} title="Use subtitles for dubbing">Use STR</th>
                        {showTarget && <th scope="col">{dub}</th>}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({ shot, files, hasVideo }) => (
                        <tr key={shot.path} style={{ cursor: "pointer" }}
                            className={shot.path === selectedPath ? "dub-selected" : ""}
                            onClick={() => onSelect(shot.path)}>
                            <th scope="row" className="text-start">
                                <button type="button" className="btn p-0 text-start text-reset fw-bold"
                                    aria-pressed={shot.path === selectedPath}>{shot.name}</button>
                            </th>
                            <FileCell shot={shot} files={files.get("EN Sub")} />
                            <td className={hasVideo ? "dub-present" : "dub-missing"}
                                aria-label={hasVideo ? "Available" : "Missing"}>{hasVideo ? "✓" : "—"}</td>
                            {showTarget && <FileCell shot={shot} files={files.get(sub)} />}
                            <td onClick={event => event.stopPropagation()}>
                                <input type="checkbox" className="form-check-input m-0 align-middle"
                                    aria-label={`Use subtitles for dubbing ${shot.name}`}
                                    disabled={!shot.shotJson}
                                    checked={usesSubtitles(shot)}
                                    onChange={event => shot.shotJson?.updateField(useSubtitlesField, event.target.checked)}
                                />
                            </td>
                            {showTarget && <FileCell shot={shot} files={files.get(dub)} />}
                        </tr>
                    ))}
                </tbody>
            </Table>
        </div>
    );
});

async function downloadTrack(shot: Shot, file: LocalText | LocalAudio) {
    const episode = shot.name.trim().replace(/\s+/g, "_");
    const url = URL.createObjectURL(await file.getFile(true));
    try {
        shot.scene.project.download_asset(url, `${episode}_${file.name}`);
    } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
}

function FileCell({ shot, files }: { shot: Shot; files?: (LocalText | LocalAudio)[] }) {
    if (!files?.length) return <td className="dub-missing" aria-label="Missing">—</td>;
    return (
        <ContextMenu.Root>
            <ContextMenu.Trigger asChild>
                <td className="dub-present" title={files.map(file => file.name).join("\n")}
                    aria-label="Available" tabIndex={0}>✓</td>
            </ContextMenu.Trigger>
            <ContextMenu.Portal>
                <ContextMenu.Content className="ContextMenuContent" onClick={event => event.stopPropagation()}>
                    {files.map(file => (
                        <ContextMenu.Item key={file.path} className="ContextMenuItem warning"
                            onSelect={() => void downloadTrack(shot, file).catch(error =>
                                window.alert(`Could not download ${file.name}: ${error.message}`))}>
                            <MenuItemIcon><FontAwesomeIcon icon={faDownload} /></MenuItemIcon>
                            Download{files.length > 1 ? " " + file.name : ""}
                        </ContextMenu.Item>
                    ))}
                </ContextMenu.Content>
            </ContextMenu.Portal>
        </ContextMenu.Root>
    );
}

const SceneDubView: React.FC<SceneProps> = observer(({ scene }) => {
    const [selectedPath, setSelectedPath] = useState<string>();
    const selectedShot = scene.shots_ordered.find(shot => shot.path === selectedPath)
        ?? scene.shots_ordered[0];
    const [progress, setProgress] = useState<{
        action: "translate" | "dub";
        language: string;
        total: number;
        completed: number;
        failed: number;
        errors: string[];
    }>();
    const processed = progress ? progress.completed + progress.failed : 0;
    const remaining = progress ? progress.total - processed : 0;
    const translatingAll = remaining > 0 && progress?.action === "translate";
    const dubbingAll = remaining > 0 && progress?.action === "dub";

    const target = scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru";
    const runBatch = async (action: "translate" | "dub", missingOnly: boolean) => {
        if (remaining > 0) return;
        const translate = action === "translate";
        const shots = scene.shots_ordered.filter(shot => {
            if (missingOnly) return translate ? needsTranslation(shot, target) : needsDub(shot, target);
            return translate || shot.getType(LocalVideo).length > 0;
        });
        if (!shots.length) return;

        setProgress({ action, language: target, total: shots.length, completed: 0, failed: 0, errors: [] });
        const task = translate ? translateSub : dubVideo;
        await runWithConcurrency(shots, translate ? 5 : 3, async shot => {
            let success = false;
            let reason = translate ? "No subtitles returned" : "No audio saved";
            try {
                success = await task(shot, target);
            } catch (error) {
                if (error instanceof Error) reason = error.message;
                console.error(action, shot.name, error);
            }
            setProgress(prev => prev && ({
                ...prev,
                completed: prev.completed + (success ? 1 : 0),
                failed: prev.failed + (success ? 0 : 1),
                errors: success ? prev.errors : [...prev.errors, shot.name + " — " + reason],
            }));
        });
    };
    return (
        <div>
            <h2>{scene.name}</h2>
            <EditableJsonTextField localJson={scene.sceneJson} field="script" fitHeight collapsed />
            <SettingsButton
                buttons={<>
                    <EditableJsonOptionSelect
                        field="settings/seed_audio/dub_dst"
                        localJson={scene.sceneJson}
                        default_val="ru"
                        values={language_codes}
                        label="Target Language"
                    />
                    <WorkflowTextModelSelect workflowName={dubbingWorkflow} />
                    <Button
                        size="sm"
                        variant="outline-success"
                        onClick={() => runBatch("translate", false)}
                        disabled={translatingAll || dubbingAll}
                    >
                        Translate All
                    </Button>
                    <Button size="sm" variant="outline-success"
                        onClick={() => runBatch("translate", true)}
                        disabled={translatingAll || dubbingAll || !scene.shots_ordered.some(shot => needsTranslation(shot, target))}>
                        Translate Missing
                    </Button>

                    <LoadingSpinner
                        isLoading={translatingAll}
                        asButton
                    />

                    <Button
                        size="sm"
                        variant="outline-primary"
                        onClick={() => runBatch("dub", false)}
                        disabled={translatingAll || dubbingAll}
                    >
                        Dub All
                    </Button>
                    <Button size="sm" variant="outline-primary"
                        onClick={() => runBatch("dub", true)}
                        disabled={translatingAll || dubbingAll || !scene.shots_ordered.some(shot => needsDub(shot, target))}>
                        Dub Missing
                    </Button>

                    <LoadingSpinner
                        isLoading={dubbingAll}
                        asButton
                    />


                </>}

                content={<>

                </>}
            />

            {progress && (
                <div className="my-2" style={{ maxWidth: 560 }}>
                    <div className="d-flex flex-wrap gap-2 small mb-1 align-items-center" role="status">
                        <strong>
                            {progress.action === "translate" ? "Translating subtitles" : "Dubbing videos"}
                            {" · "}{progress.language.toUpperCase()}
                        </strong>
                        <span>{progress.completed} / {progress.total} completed</span>
                        <span>· {remaining} remaining</span>
                        {progress.failed > 0 && <span className="text-warning">· {progress.failed} failed</span>}
                        {!remaining && <button className="btn-close ms-auto" aria-label="Dismiss progress"
                            onClick={() => setProgress(undefined)} />}
                    </div>
                    <ProgressBar style={{ height: 10 }}>
                        <ProgressBar variant={progress.action === "translate" ? "success" : "primary"}
                            animated={remaining > 0} now={progress.completed} max={progress.total}
                            aria-label="Completed" />
                        <ProgressBar variant="danger" now={progress.failed} max={progress.total}
                            aria-label="Failed" />
                    </ProgressBar>
                    {progress.errors.length > 0 && (
                        <details className="small text-warning text-break">
                            <summary>Show errors</summary>
                            {progress.errors.map((message, index) => <div key={index}>{message}</div>)}
                        </details>
                    )}
                </div>
            )}
            <DubbingSummary scene={scene} selectedPath={selectedShot?.path} onSelect={setSelectedPath} />

            {selectedShot && (
                <ShotDubbingPreview
                    key={selectedShot.path}
                    shot={selectedShot}
                    scene={scene}
                    language_codes={language_codes}
                />
            )}

            <div style={{ height: "500px" }} />
        </div>
    );
});

export default SceneDubView;


async function runWithConcurrency<T>(
    items: T[],
    maxConcurrent: number,
    task: (item: T) => Promise<void>
) {
    let index = 0;

    const workers = Array.from(
        { length: Math.min(maxConcurrent, items.length) },
        async () => {
            while (index < items.length) {
                const currentIndex = index++;
                await task(items[currentIndex]);
            }
        }
    );

    await Promise.all(workers);
}

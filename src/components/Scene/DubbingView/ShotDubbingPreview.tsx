import React, { useRef } from "react";
import { observer } from "mobx-react-lite";
import { Button } from "react-bootstrap";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClosedCaptioning, faVolumeHigh } from "@fortawesome/free-solid-svg-icons";
import { AI } from "../../../classes/AiProviders/AI_Generic";
import { WorkflowTextModelSelect } from "../../../classes/AiProviders/AI_Generic_Components";
import { SeedanceAI } from "../../../classes/AiProviders/Providers/Byteplus";
import { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import { LocalText } from "../../../classes/fileSystem/LocalText";
import { LocalVideo } from "../../../classes/fileSystem/LocalVideo";
import type { Shot } from "../../../classes/Shot";
import LoadingSpinner from "../../Atomic/LoadingSpinner";
import SettingsButton from "../../Atomic/SettingsButton";
import AudioTextPreview from "../../ContentViews/ScriptView/Voiceover/AudioTextPreview";
import EditableJsonTextField, { EditableJsonOptionSelect, EditableJsonToggleButton } from "../../MediaComponents/LocalJson/EditableJsonTextField";
import MediaVideo from "../../MediaComponents/MediaVideo";
import { dub_language_names } from "../DubbingView";
import { subtitleCues } from "./subtitleText";

export const dubbingWorkflow = "dub_generate_subs";
export const useSubtitlesField = `${dubbingWorkflow}/use_subtitles`;

export function usesSubtitles(shot: Shot): boolean {
    return shot.shotJson?.getField(useSubtitlesField) ?? true;
}
// Keep audio players mounted for subtitle timecode playback.
const showFileList = false;
const wf_prompt_field = `workflows/${dubbingWorkflow}/prompt`;
const wf_loading = `${dubbingWorkflow}/loading`;
const wf_loading_dub = `${dubbingWorkflow}/loading_dub`;

interface Props {
    shot: any;
    scene: any;
    language_codes: string[];
}

const ShotDubbingPreview: React.FC<Props> = observer(({
    shot,
    scene,
    language_codes,
}) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const shot_video = shot.getType(LocalVideo)[0];

    const target_language =
        scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru";

    const loading_sub_translate = shot.shotJson?.getField(wf_loading) ?? false;
    const loading_dub = shot.shotJson?.getField(wf_loading_dub) ?? false;
    const subtitles: LocalText[] = shot.getType(LocalText);
    const languages = target_language === "en" ? ["en"] : ["en", target_language];

    const tracks: LocalAudio[] = shot.getType(LocalAudio);
    const media = language_codes.map(code => {
        const base = "sub_" + code.toLowerCase();
        const file = subtitles.find(item => item.name.toLowerCase() === base + ".vtt")
            ?? subtitles.find(item => item.name.toLowerCase() === base + ".srt");
        const audio = tracks.find(track => track.name_no_extension.toLowerCase() === base);
        return { code, file, audio };
    }).filter(item => item.file || item.audio);
    const dub = media.find(item => item.code === target_language)?.audio;
    const players = useRef(new Map<string, HTMLAudioElement>());
    const activeDub = useRef<HTMLAudioElement | null>(null);

    React.useEffect(() => () => {
        activeDub.current?.pause();
        activeDub.current = null;
        if (videoRef.current) videoRef.current.muted = false;
    }, [target_language]);

    const syncDub = (video: HTMLVideoElement, resume = false) => {
        const audio = activeDub.current;
        if (!audio) return;
        if (!resume && audio.paused) return;
        if (Math.abs(audio.currentTime - video.currentTime) > 0.15) {
            audio.currentTime = video.currentTime;
        }
        audio.playbackRate = video.playbackRate;
        if (resume && !video.paused && !video.seeking && audio.paused && !audio.ended) {
            void audio.play().catch(console.error);
        }
    };

    const playFrom = (seconds: number, translated: boolean) => {
        const video = videoRef.current;
        if (!video) return;
        const audio = translated && dub ? players.current.get(dub.path) : null;
        if (translated && !audio) return;
        for (const player of players.current.values()) {
            if (player !== audio) player.pause();
        }
        activeDub.current = audio ?? null;
        video.muted = translated;
        video.currentTime = seconds;
        if (audio) {
            audio.currentTime = seconds;
            audio.playbackRate = video.playbackRate;
            audio.muted = false;
            void audio.play().catch(console.error);
        }
        void video.play().catch(error => {
            if (error.name !== "AbortError") {
                audio?.pause();
                console.error(error);
            }
        });
    };

    const playVideo = () => {
        activeDub.current = null;
        const video = videoRef.current;
        if (!video) return;

        video.pause();
        video.currentTime = 0;
        video.muted = true;

        void video.play().catch(console.error);
    };

    return (
        <div>
            <h3>{shot.name}</h3>
            {media.length > 0 && (
                <div className="d-flex flex-wrap gap-1 mb-2" role="group" aria-label="Target Language">
                    {media.map(({ code, file, audio }) => {
                        const label = [dub_language_names[code], file && "Subtitles", audio && "Audio"]
                            .filter(Boolean).join(" · ");
                        return (
                            <Button key={code} size="sm" variant="outline-primary"
                                className="d-inline-flex align-items-center gap-1"
                                active={code === target_language} aria-pressed={code === target_language}
                                title={label} aria-label={label}
                                onClick={() => scene.sceneJson?.updateField("settings/seed_audio/dub_dst", code)}>
                                {code.toUpperCase()}
                                {file && <FontAwesomeIcon icon={faClosedCaptioning} />}
                                {audio && <FontAwesomeIcon icon={faVolumeHigh} />}
                            </Button>
                        );
                    })}
                </div>
            )}

            {shot_video && <>
                <SettingsButton
                    buttons={<>
                        <Button
                            size="sm"
                            variant="outline-success"
                            onClick={() => translateSub(shot)}
                        >
                            Translate Subs
                        </Button>

                        <EditableJsonOptionSelect
                            field="settings/seed_audio/dub_dst"
                            localJson={scene.sceneJson}
                            default_val="ru"
                            values={language_codes}
                            label="Target Language"
                        />
                        <WorkflowTextModelSelect workflowName={dubbingWorkflow} />

                        <LoadingSpinner
                            isLoading={loading_sub_translate}
                            asButton
                        />

                        <Button
                            onClick={() => dubVideo(shot)}
                            size="sm"
                            variant="outline-success"
                        >
                            Dub Video
                        </Button>

                        <EditableJsonToggleButton
                            localJson={shot.shotJson}
                            field={useSubtitlesField}
                            default_val={true}
                            label="STR"
                        />

                        <LoadingSpinner
                            isLoading={loading_dub}
                            asButton
                        />

                    </>}
                    content={<>
                        <EditableJsonTextField
                            localJson={shot.scene.project.projinfo}
                            field={wf_prompt_field}
                        />

                        <EditableJsonTextField
                            localJson={shot.shotJson}
                            field="sub_preview"
                        />

                        <Button onClick={async () => {
                            const text = shot.shotJson!.getField("sub_preview");

                            const sub = await LocalText.create(
                                shot,
                                `sub_${target_language}.vtt`,
                                text
                            );

                            sub.save();
                        }}>
                            Save Subs
                        </Button>
                    </>}
                />

                <br />
            </>}

            <div className="d-flex flex-wrap gap-3 mb-3">
                {shot_video && <MediaVideo
                    ref={videoRef}
                    onPause={() => activeDub.current?.pause()}
                    onWaiting={() => activeDub.current?.pause()}
                    onPlaying={event => syncDub(event.currentTarget, true)}
                    onSeeked={event => syncDub(event.currentTarget, true)}
                    onTimeUpdate={event => syncDub(event.currentTarget)}
                    onRateChange={event => syncDub(event.currentTarget)}
                    style={{ maxWidth: "100%", objectFit: "contain" }}
                    localVideo={shot_video}
                    autoPlay={false}
                    controls={true}
                    height={500}
                    playOnHover={false}
                    draggable={false}
                />}
                {languages.map(language => {
                    const file = media.find(item => item.code === language)?.file;
                    const cues = subtitleCues(file?.text ?? "");
                    return (
                        <section key={language} style={{ flex: "1 1 220px", minWidth: 0 }}>
                            <h5>{dub_language_names[language]} ({language.toUpperCase()})</h5>
                            <div lang={language} dir="auto"
                                style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                                {cues.length ? cues.map(({ stamp, start, body }, index) => (
                                    <div key={index} className="mb-2">
                                        {start !== undefined && (
                                            <button type="button" dir="ltr"
                                                className="btn btn-link btn-sm p-0 me-2 font-monospace"
                                                disabled={!shot_video || (language !== "en" && !dub)}
                                                title={language !== "en" && !dub ? "No dubbing audio" : undefined}
                                                onClick={() => playFrom(start, language !== "en")}>
                                                {stamp}
                                            </button>
                                        )}
                                        {body}
                                    </div>
                                )) :
                                    <span className="text-body-secondary">No subtitles</span>}
                            </div>
                        </section>
                    );
                })}
            </div>

            {showFileList && subtitles.map(child => {
                if (child.extension !== "vtt") return null;

                return (
                    <div
                        key={child.path}
                        onClick={() => console.log(child.text)}
                        title={child.text}
                    >
                        {child.name}
                    </div>
                );
            })}

            {tracks.map(audio => (
                <div key={audio.path} hidden={!showFileList}>
                    <AudioTextPreview
                        localAudio={audio}
                        audioElementRef={element => {
                            if (element) players.current.set(audio.path, element);
                            else players.current.delete(audio.path);
                        }}
                        onPlay={playVideo}
                    />
                </div>
            ))}

            <br />
            <br />
        </div>
    );
});

function vttToSrt(vtt: string): string {
    return vtt
        .replace(/^WEBVTT[^\r\n]*\r?\n/, "")
        .replace(/^NOTE[\s\S]*?(?=\r?\n\r?\n|$)/gm, "")
        .replace(/^STYLE[\s\S]*?(?=\r?\n\r?\n|$)/gm, "")
        .replace(/^REGION[\s\S]*?(?=\r?\n\r?\n|$)/gm, "")
        .replace(/(\d{2}:\d{2}:\d{2})\.(\d{3})/g, "$1,$2")
        .trim()
        .split(/\r?\n\r?\n/)
        .map((cue, index) => {
            const lines = cue.trim().split(/\r?\n/);
            if (!lines[0].includes("-->")) lines.shift();
            if (!lines[0]?.includes("-->")) return null;
            return `${index + 1}\n${lines.join("\n")}`;
        })
        .filter(Boolean)
        .join("\n\n");
}

function subtitleFile(shot: Shot, language: string) {
    const files = shot.getType(LocalText);
    const base = "sub_" + language.toLowerCase();
    return files.find(file => file.name.toLowerCase() === base + ".vtt")
        ?? files.find(file => file.name.toLowerCase() === base + ".srt");
}

export function needsTranslation(shot: Shot, language: string) {
    return language !== "en" && !subtitleFile(shot, language)
        && !!subtitleFile(shot, "en")?.text.trim();
}

export function needsDub(shot: Shot, language: string) {
    return shot.getType(LocalVideo).length > 0 && !shot.getType(LocalAudio)
        .some(audio => audio.name_no_extension.toLowerCase() === "sub_" + language.toLowerCase());
}

export async function dubVideo(shot: any, language?: string) {
    const shot_video = shot.getType(LocalVideo)[0];
    if (!shot_video) return false;

    const target_language =
        language ?? shot.scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru";

    let subtitleText: string | undefined;
    if (usesSubtitles(shot)) {
        const file = subtitleFile(shot, target_language);
        subtitleText = file?.name.toLowerCase().endsWith(".vtt") ? vttToSrt(file.text) : file?.text.trim();
    }

    shot.shotJson?.updateField(wf_loading_dub, true);

    try {
        const video = await shot_video.uploadToR2();

        const result = await SeedanceAI.dubVideo({
            video,
            target_language,
            ...(subtitleText ? { subtitleText } : {})
        });

        const audio = result.raw.content.audios[0];
        if (!audio) return false;

        const folder = shot_video.parentFolder!;
        const saved = await folder.saveDownload(audio.r2url, `sub_${target_language}`);
        if (!saved) return false;
        try {
            await folder.load_file(saved);
        } catch (error) {
            console.warn("Dub saved, but preview failed to load", shot.name, saved.name, error);
        }
        return true;
    } finally {
        shot.shotJson?.updateField(wf_loading_dub, false);
    }
}

export async function translateSub(shot: any, language?: string) {
    shot.shotJson?.updateField(wf_loading, true);

    try {
        const en_sub_file = subtitleFile(shot, "en");

        const target_language =
            language ?? shot.scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru";

        const sub_text = en_sub_file?.text ?? "";
        const script = shot.scene.script;
        const workflow = shot.scene.project.workflows[dubbingWorkflow];

        const messages = [
            workflow.prompt ?? "",
            `script:\n${script}`,
            `target language: ${dub_language_names[target_language]}`,
            "en_sub file:",
            sub_text,
        ];

        const res = await AI.sendMessages(
            messages,
            workflow.model,
        );

        if (typeof res === "string" && res.trim()) {
            await shot.shotJson!.updateField("sub_preview", res);

            const sub = await LocalText.create(
                shot,
                `sub_${target_language}.vtt`,
                res
            );

            await sub.save();
            return true;
        }
        return false;
    } finally {
        shot.shotJson?.updateField(wf_loading, false);
    }
}



export default ShotDubbingPreview;

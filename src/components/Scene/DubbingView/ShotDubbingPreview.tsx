import React, { useRef } from "react";
import { observer } from "mobx-react-lite";
import { Button } from "react-bootstrap";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSquare, faSquareCheck } from "@fortawesome/free-solid-svg-icons";
import { AI } from "../../../classes/AiProviders/AI_Generic";
import { WorkflowTextModelSelect } from "../../../classes/AiProviders/AI_Generic_Components";
import { SeedanceAI } from "../../../classes/AiProviders/Providers/Byteplus";
import { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import { LocalText } from "../../../classes/fileSystem/LocalText";
import { LocalVideo } from "../../../classes/fileSystem/LocalVideo";
import LoadingSpinner from "../../Atomic/LoadingSpinner";
import SettingsButton from "../../Atomic/SettingsButton";
import AudioTextPreview from "../../ContentViews/ScriptView/Voiceover/AudioTextPreview";
import EditableJsonTextField, { EditableJsonOptionSelect } from "../../MediaComponents/LocalJson/EditableJsonTextField";
import MediaVideo from "../../MediaComponents/MediaVideo";
import { dub_language_names } from "../DubbingView";

const wf_name = "dub_generate_subs";
const wf_prompt_field = `workflows/${wf_name}/prompt`;
const wf_loading = `${wf_name}/loading`;
const wf_loading_dub = `${wf_name}/loading_dub`;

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

    const sub_file = shot.getByPath(
        shot.path + `/sub_${target_language}.vtt`,
        LocalText
    );

    const loading_sub_translate = shot.shotJson?.getField(wf_loading) ?? false;
    const loading_dub = shot.shotJson?.getField(wf_loading_dub) ?? false;

    const playVideo = () => {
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

            {shot_video && <>
                <MediaVideo
                    ref={videoRef}
                    localVideo={shot_video}
                    autoPlay={false}
                    controls={true}
                    height={500}
                    playOnHover={false}
                    draggable={false}
                />

                <br />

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
                            label="dst"
                        />

                        <WorkflowTextModelSelect workflowName={wf_name} />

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

                        <Button
                            size="sm"
                            variant={sub_file ? "outline-primary" : "outline-secondary"}
                        >
                            STR <FontAwesomeIcon icon={sub_file ? faSquareCheck : faSquare} />
                        </Button>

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

            {shot.getType(LocalText).map((child: LocalText) => {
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

            {shot.getType(LocalAudio).map((audio: LocalAudio) => (
                <div key={audio.path}>
                    <AudioTextPreview
                        localAudio={audio}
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
        .replace(/^\s*[\w-]+\s*$/gm, "")
        .trim()
        .split(/\r?\n\r?\n/)
        .map((cue, index) => {
            const lines = cue.trim().split(/\r?\n/);
            if (!lines.length || !lines[0].includes("-->")) return null;
            return `${index + 1}\n${lines.join("\n")}`;
        })
        .filter(Boolean)
        .join("\n\n");
}

export async function dubVideo(shot: any) {
    const shot_video = shot.getType(LocalVideo)[0];
    if (!shot_video) return;

    const target_language =
        shot.scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru";

    const sub_file = shot.getByPath(
        shot.path + `/sub_${target_language}.vtt`,
        LocalText
    );

    shot.shotJson?.updateField(wf_loading_dub, true);

    try {
        const video = await shot_video.uploadToR2();

        const result = await SeedanceAI.dubVideo({
            video,
            target_language,
            subtitleText: sub_file ? vttToSrt(sub_file.text) : undefined
        });

        const audio = result.raw.content.audios[0];
        if (!audio) return;

        const res_media = await shot_video.parentFolder!.downloadFromUrl(
            audio.r2url,
            `sub_${target_language}`
        ) as LocalAudio;

        console.log("Translated audio:", res_media);
    } finally {
        shot.shotJson?.updateField(wf_loading_dub, false);
    }
}

export async function translateSub(shot: any) {
    shot.shotJson?.updateField(wf_loading, true);

    try {
        const en_sub_file = shot.getByPath(
            shot.path + "/sub_en.vtt",
            LocalText
        );

        const target_language =
            shot.scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru";

        const sub_text = en_sub_file?.text ?? "";
        const script = shot.scene.script;
        const workflow = shot.scene.project.workflows[wf_name];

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

        if (typeof res === "string") {
            await shot.shotJson!.updateField("sub_preview", res);

            const sub = await LocalText.create(
                shot,
                `sub_${target_language}.vtt`,
                res
            );

            sub.save();
        }
    } finally {
        shot.shotJson?.updateField(wf_loading, false);
    }
}



export default ShotDubbingPreview;

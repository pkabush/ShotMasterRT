import { observer } from "mobx-react-lite";
import { Button } from "react-bootstrap";
import { MediaKitAI } from "../../../classes/AiProviders/Providers/Mediakit";
import { EditableJsonOptionSelect } from "../../MediaComponents/LocalJson/EditableJsonTextField";
import { SeedanceAI } from "../../../classes/AiProviders/Providers/Byteplus";
import type { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import type { LocalVideoProps } from "../../PropsGeneric";
import { mb_compressLocalVideo } from "../../../classes/Ffmpeg/mediabunnyService";
import { LocalVideo } from "../../../classes/fileSystem/LocalVideo";
import { Project } from "../../../classes/fileSystem/Project";
import { RenameFile } from "../../MediaFolder/EditWindows/ImageEditWindow";


export const BytePlus_MediaKitVideo: React.FC<LocalVideoProps> = observer(({ localVideo }) => {


    return <>
        Name : {localVideo.name}
        <br />
        Resolution: {localVideo._width} x {localVideo._height}
        <br />
        Size: {localVideo.formattedSize}
        <br />
        Modified: {localVideo.formattedLastModified} | {localVideo.lastModifiedDays} days ago
        <br />
        <RenameFile localFile={localVideo} />
        <br />


        <div className="btn-group mb-2" role="group">
            <Button size="sm" variant="outline-success" onClick={async () => {
                console.log("[ENCHANCE Video] local video", localVideo);
                const shot = localVideo.shot;
                if (!shot) return;


                const video_url = await localVideo.uploadToR2();
                console.log("[ENCHANCE Video] r2 url", video_url);

                const payload = {
                    video_url,
                    scene: localVideo.mediaJson?.getField("settings/mediakit/scene") ?? "short_series",
                    resolution: localVideo.mediaJson?.getField("settings/mediakit/resolution") ?? "1080p",
                    tool_version: localVideo.mediaJson?.getField("settings/mediakit/tool_version") ?? "standard",
                    enhance_style: localVideo.mediaJson?.getField("settings/mediakit/style") ?? "clear",
                }

                console.log("[ENCHANCE] Payload", payload);

                const res = await MediaKitAI.enhanceVideo(payload);
                console.log("[ENCHANCE Video] res", res);

                if (!res) return;

                shot.tasksJson!.addTask(res.task_id, {
                    provider: res.provider,
                    geninfo: {}
                })

            }}>
                Enchance
            </Button>

            <EditableJsonOptionSelect
                field="settings/mediakit/tool_version"
                localJson={localVideo.mediaJson}
                default_val="standard"
                values={["standard", "professional"]}
            />

            <EditableJsonOptionSelect
                field="settings/mediakit/resolution"
                localJson={localVideo.mediaJson}
                default_val="1080p"
                values={["720p",
                    "1080p",
                    "2k",
                    "1440p",
                    "4k",
                    "6k",
                    "8k"]}
            />

            <EditableJsonOptionSelect
                field="settings/mediakit/scene"
                localJson={localVideo.mediaJson}
                default_val="short_series"
                label="scene"
                values={["aigc",
                    "short_series",
                    "ugc",
                    "old_film"]}
            />

            <EditableJsonOptionSelect
                field="settings/mediakit/style"
                localJson={localVideo.mediaJson}
                default_val="clear"
                label="style"
                values={
                    localVideo.mediaJson?.getField("settings/mediakit/tool_version") === "pro" ?
                        [
                            "natural",
                            "soft",
                            "balanced",
                            "clear",
                            "hd"
                        ] :
                        [
                            "balanced",
                            "clear"
                        ]
                }
            />

            <Button
                href="https://docs.byteplus.com/en/docs/byteplus-vod/ai-mediakit-video-quality-enhancement?lang=en"
                size="sm"
                variant="outline-secondary"
            >?</Button>
        </div>
        <br />

        <BytePlus_TranslateVideo localVideo={localVideo} />


        <br />
        <BytePlus_CompressVideo localVideo={localVideo} />






    </>
});




export const BytePlus_TranslateVideo: React.FC<LocalVideoProps> = observer(({ localVideo }) => {

    const translateVideo = async () => {
        const video = await localVideo.uploadToR2();

        const result = await SeedanceAI.dubVideo({
            video,
            target_language:
                localVideo.mediaJson?.getField("settings/seed_audio/dub_dst") ?? "ru",
        });

        console.log("Audio task ID:", result.id);
        console.log("Raw response:", result.raw);

        const audio = result.raw.content.audios[0];

        if (!audio) return;

        const res_media = await localVideo.parentFolder!.downloadFromUrl(
            audio.r2url,
            result.id
        ) as LocalAudio;

        console.log("Translated audio:", res_media);
    };

    return (
        <div className="btn-group mb-2" role="group">
            <Button
                size="sm"
                variant="outline-success"
                onClick={translateVideo}
            >
                Translate Video
            </Button>

            <EditableJsonOptionSelect
                field="settings/seed_audio/dub_dst"
                localJson={localVideo.mediaJson}
                default_val="ru"
                values={[
                    "zh", "en", "ja", "ko", "de", "fr",
                    "pt-BR", "th", "id", "vi", "ms", "fil",
                    "it", "ru", "nl", "pl", "tr", "sv",
                    "es-ES", "es-MX", "ar", "pt-PT", "fi",
                    "da", "no", "cs", "hu", "el", "ro", "hi"
                ]}
                label="dst"
            />
        </div>
    );
});



export const BytePlus_CompressVideo: React.FC<LocalVideoProps> = observer(({ localVideo }) => {

    const project = Project.getProject();

    const compressVideo = async () => {
        console.log("Compressing Video");

        const heightValue = project.projinfo?.getField("settings/conpress_video/height") ?? "";
        const bitrateValue = project.projinfo?.getField("settings/conpress_video/bitrate") ?? "800000";

        const height = heightValue === "" ? undefined : Number(heightValue);
        const bitrate = Number(bitrateValue);

        const compressed = await mb_compressLocalVideo(localVideo, {
            targetHeight: height,
            bitrate,
        });

        LocalVideo.fromBlob(
            compressed,
            localVideo.parentFolder!,
            localVideo.name_no_extension + `_${height ?? "original"}p.mp4`
        );
    };

    return (
        <div className="btn-group mb-2" role="group">
            <Button
                size="sm"
                variant="outline-success"
                onClick={compressVideo}
            >
                Compress Video
            </Button>

            <EditableJsonOptionSelect
                field="settings/conpress_video/height"
                localJson={project.projinfo}
                default_val="480"
                label="height"
                values={["", "480", "720", "1080"]}
            />

            <EditableJsonOptionSelect
                field="settings/conpress_video/bitrate"
                localJson={project.projinfo}
                default_val="800000"
                label="bitrate"
                values={[
                    "300000",
                    "500000",
                    "800000",
                    "1000000",
                    "1500000",
                    "2000000",
                    "4000000",
                    "8000000"
                ]}
            />

        </div>
    );
});
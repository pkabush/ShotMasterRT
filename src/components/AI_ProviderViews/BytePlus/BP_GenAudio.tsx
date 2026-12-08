import { observer } from "mobx-react-lite";
import type { Shot } from "../../../classes/Shot";
import EditableJsonTextField, { EditableJsonOptionSelect } from "../../MediaComponents/LocalJson/EditableJsonTextField";
import { Button } from "react-bootstrap";
import { SeedanceAI } from "../../../classes/AiProviders/Providers/Byteplus";
import { MediaFolderGallery } from "../../MediaFolder/MediaFolderGallery";
import { TagsFolderContainer } from "../../ReferencesView/FolderTagsContainer";
import { Project } from "../../../classes/fileSystem/Project";
import type { LocalFolder } from "../../../classes/fileSystem/LocalFolder";
import { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import { LocalVideo } from "../../../classes/fileSystem/LocalVideo";
import { runInAction } from "mobx";
import LoadingSpinner from "../../Atomic/LoadingSpinner";

interface ShotProps {
    shot: Shot;
}

export const BP_GenAudio: React.FC<ShotProps> = observer(({ shot }) => {




    return <>
        <h4>Text 2 Audio</h4>
        <EditableJsonTextField localJson={shot.shotJson} field="audio_prompt" fitHeight />

        <TagsFolderContainer tags={shot.references} folders={[
            Project.getProject(),
            shot as LocalFolder
        ]} />


        <div className="btn-group mb-2" role="group">
            <Button
                size="sm"
                variant="outline-success"
                onClick={async () => {
                    runInAction(() => { shot.is_submitting_video = true; });

                    try {
                        // Audio Refs
                        const audios = await Promise.all(
                            (shot.references?.getActiveType(LocalAudio) ?? []).map(
                                local_audio => local_audio.uploadToR2()
                            )
                        );

                        const local_video = shot.references?.getActiveType(LocalVideo)[0];
                        const video = local_video ? await local_video.uploadToR2() : undefined;

                        console.log("[GEN_AUDIO] Audio References", audios);

                        const result = await SeedanceAI.generateAudio({
                            text: shot.shotJson?.getField("audio_prompt"),
                            audios,
                            video,
                            output_format: shot.shotJson?.getField("settings/seed_audio/output_format"),
                        });

                        console.log("Audio task ID:", result.id);
                        console.log("Raw response:", result.raw);

                        if (result.raw.content.audios[0]) {
                            console.log(result.raw.content.audios[0].r2url);
                            const res_media = await shot.MediaFolder_results!.downloadFromUrl(result.raw.content.audios[0].r2url, result.id) as LocalAudio;
                            console.log(res_media);
                        }


                    } catch (err) {
                        console.error("Submitting Audio Generation Failed:", err);
                    } finally {
                        runInAction(() => { shot.is_submitting_video = false; });
                    }
                }}>Generate</Button >

            {/** 
            <Button size="sm" variant="outline-success" onClick={async () => {

                const audioBlob = await SeedanceAI.generateTTSComplete({
                    voice_id: "multi_male_yangguangjieshuonan_v3_uranus_bigtts",
                    text: shot.shotJson?.getField("audio_prompt"),
                });

                LocalAudio.fromBlob(audioBlob,shot.MediaFolder_results!, "tts");

            }}>TTS</Button>
            */}

            <EditableJsonOptionSelect field="settings/seed_audio/output_format" localJson={shot.shotJson} default_val="wav"
                values={["wav", "mp3", "pcm", "ogg_opus"]}
            />
            <LoadingSpinner isLoading={shot.is_submitting_video} asButton />
            <Button size="sm"
                variant="outline-secondary"
                href="https://bytedance.larkoffice.com/wiki/ZajGw27XviTH8vk25ITcaSoZnyd">
                ?
            </Button>



        </div>


        <MediaFolderGallery mediaFolder={shot.MediaFolder_results} label="Source Image" defaultCollapsed={true} />

    </>
});
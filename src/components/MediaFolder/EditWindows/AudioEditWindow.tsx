import { observer } from "mobx-react-lite";
import type { LocalAudioProps } from "../../PropsGeneric";
import { LocalAudioComponent } from "../../MediaComponents/MediaGalleryAudio";
import { RenameFile } from "./ImageEditWindow";
import SettingsButton from "../../Atomic/SettingsButton";
import { Button } from "react-bootstrap";
import EditableJsonTextField from "../../MediaComponents/LocalJson/EditableJsonTextField";
import { SeedanceAI } from "../../../classes/AiProviders/Providers/Byteplus";
import type { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import { Project } from "../../../classes/fileSystem/Project";




export const LocalAudioEditWindow: React.FC<LocalAudioProps> = observer(({
    localAudio,
}) => {

    return <>
        <div className="m-1 border p-3">
            <h3>AudioEdit</h3>
            {localAudio.name}
            <br />
            <LocalAudioComponent localAudio={localAudio} controls style={{ width: '100%', height: '35px' }} />
            <RenameFile localFile={localAudio} />
            <br />
            Size: {localAudio.formattedSize}
            <br />
            Modified: {localAudio.formattedLastModified} | {localAudio.lastModifiedDays} days ago
            <br />
            <br />

            <SettingsButton
                buttons={<>
                    <Button
                        size='sm'
                        variant="outline-success"
                        onClick={async () => {
                            console.log("[BP Separate Audio]", localAudio);
                            const audio = await localAudio.uploadToR2();
                            const res = await SeedanceAI.stemSeparateAudio({
                                prompt: Project.getProject().projinfo?.getField("workflows/bp_stem_audio_separation/prompt") ?? undefined,
                                audio
                            })

                            const audios = res.raw?.content?.audios ?? [];

                            for (const [index, audio] of audios.entries()) {
                                if (!audio?.r2url) {
                                    console.warn(`[BP Separate Audio] Missing audio URL at index ${index}`);
                                    continue;
                                }

                                const type = audio.type || "audio";

                                // Example: vocals_0, sfx_1, bgm_2
                                const filename = `${res.id}_${type}_${index}`;

                                console.log(`[BP Separate Audio] Saving ${filename}:`, audio.r2url);

                                const res_media = await localAudio.parentFolder!.downloadFromUrl(
                                    audio.r2url,
                                    filename
                                ) as LocalAudio;
                                console.log("[BP Separate Audio] Saved", res_media);

                            }

                        }}
                    >
                        Bytedance Separate Audio
                    </Button>


                </>}
                content={<>
                    <EditableJsonTextField
                        localJson={Project.getProject().projinfo}
                        field="workflows/bp_stem_audio_separation/prompt"
                        default_value=""
                    />

                    DefaultPrompt:
                    <br />
                    Split this audio into separate tracks for vocals, sound effects, and background music, and provide the name and content description for each track.
                </>}
            />



        </div>
    </>




});
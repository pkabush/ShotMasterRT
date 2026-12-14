import { observer } from "mobx-react-lite";
import type { SceneProps } from "../PropsGeneric";
import { LocalText } from "../../classes/fileSystem/LocalText";
import { LocalVideo } from "../../classes/fileSystem/LocalVideo";
import MediaVideo from "../MediaComponents/MediaVideo";
import { EditableJsonOptionSelect } from "../MediaComponents/LocalJson/EditableJsonTextField";
import { LocalAudio } from "../../classes/fileSystem/LocalAudio";
import { SeedanceAI } from "../../classes/AiProviders/Providers/Byteplus";
import { Button } from "react-bootstrap";
import AudioTextPreview from "../ContentViews/ScriptView/Voiceover/AudioTextPreview";





const SceneDubView: React.FC<SceneProps> = observer(({ scene }) => { // <--- observer

    return (
        <div>
            <h2>{scene.name}</h2>

            <EditableJsonOptionSelect
                field="settings/seed_audio/dub_dst"
                localJson={scene.sceneJson}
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


            {scene.shots_ordered.map((shot) => {

                const shot_video = shot.getType(LocalVideo)[0];

                const translateVideo = async () => {
                    const target_language = scene.sceneJson?.getField("settings/seed_audio/dub_dst") ?? "ru";
                    const video = await shot_video.uploadToR2();
                    const result = await SeedanceAI.dubVideo({
                        video,
                        target_language,
                    });

                    console.log("Audio task ID:", result.id);
                    console.log("Raw response:", result.raw);

                    const audio = result.raw.content.audios[0];

                    if (!audio) return;

                    const res_media = await shot_video.parentFolder!.downloadFromUrl(
                        audio.r2url,
                        `sub_${target_language}`
                    ) as LocalAudio;

                    console.log("Translated audio:", res_media);
                };


                return <>
                    <h3>{shot.name}</h3>
                    {shot_video && <>
                        <MediaVideo
                            localVideo={shot_video}
                            autoPlay={false}
                            controls={true}
                            height={500}
                            playOnHover={false}
                            draggable={false}
                        />
                        <br />

                        <Button onClick={translateVideo} size="sm" variant="outline-success">
                            Translate
                        </Button>

                        <br />

                    </>}


                    {shot.getType(LocalText).map((child) => {
                        if (child.extension != "vtt") return null;

                        return <>
                            <div
                                onClick={async () => {
                                    console.log(child.text);
                                }}
                                title={child.text}
                            >{child.name}</div>

                        </>
                    })}

                    {shot.getType(LocalAudio).map((audio) => {
                        return <div><AudioTextPreview localAudio={audio} /></div>
                    })}


                    <br />
                    <br />
                </>
            })}


            <div style={{ height: "500px" }}></div>
        </div>
    );
});




export default SceneDubView;
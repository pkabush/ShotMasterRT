
import React, { useState } from "react";
import { KlingAI } from "../../../classes/AiProviders/Providers/KlingAI";
import { LocalVideo } from "../../../classes/fileSystem/LocalVideo";
import type { LocalImage } from "../../../classes/fileSystem/LocalImage";
import LoadingButton from "../../Atomic/LoadingButton";
import EditableJsonTextField from "../../MediaComponents/LocalJson/EditableJsonTextField";
import RefImagesPreview from "../../MediaComponents/RefImagesPreview";
import SimpleSelect from "../../Atomic/SimpleSelect";

interface KlingVideoEditProps {
    localVideo: LocalVideo;
    onVideoTaskCreated?: (result: any) => void;
    reference_images?: LocalImage[];
}

type OmniMode =
    typeof KlingAI.options.omni_video.mode[keyof typeof KlingAI.options.omni_video.mode];

type OmniModel =
    typeof KlingAI.options.omni_video.model[keyof typeof KlingAI.options.omni_video.model];

type KeepOriginalSound =
    typeof KlingAI.options.omni_video.video.keep_original_sound[keyof typeof KlingAI.options.omni_video.video.keep_original_sound];

const KlingVideoEdit: React.FC<KlingVideoEditProps> = ({
    localVideo,
    onVideoTaskCreated,
    reference_images = [],
}) => {
    const [generating, setGenerating] = useState(false);
    const [useReferences, setUseReferences] = useState(false);

    const [mode, setMode] = useState<OmniMode>(
        KlingAI.options.omni_video.mode.pro
    );

    const [model, setModel] = useState<OmniModel>(
        KlingAI.options.omni_video.model.o1
    );

    const [keepSound, setKeepSound] = useState<KeepOriginalSound>(
        KlingAI.options.omni_video.video.keep_original_sound.yes
    );

    const handleGenerate = async () => {
        setGenerating(true);

        try {
            const webUrl = await localVideo.getWebUrl();
            const prompt = localVideo.mediaJson?.getField("video_edit_prompt");

            const image_list = [];

            if (useReferences) {
                for (const refImage of reference_images) {
                    image_list.push({
                        image_url: (await refImage.getBase64()).rawBase64,
                    });
                }
            }

            const result = await KlingAI.omniVideo({
                prompt,
                model,
                mode,
                video_list: [
                    {
                        video_url: webUrl,
                        refer_type: KlingAI.options.omni_video.video.refer_type.base,
                        keep_original_sound: keepSound,
                    },
                ],
                image_list: image_list.length ? image_list : undefined,
            });

            (result as any).geninfo = {
                workflow: "kling_VideoEditO1",
                prompt,
                model,
                source: localVideo.path,
                refs: useReferences
                    ? reference_images.map(img => img.path)
                    : undefined,
                kling: {
                    mode,
                    keep_original_sound: keepSound,
                },
            };

            onVideoTaskCreated?.(result);

        } catch (err) {
            console.error("GenerateVideoEdit failed:", err);
        } finally {
            setGenerating(false);
        }
    };

    return (
        <div className="flex-grow-1 d-flex flex-column">

            <label className="d-flex align-items-center gap-2 mb-2">
                <input
                    type="checkbox"
                    checked={useReferences}
                    onChange={(e) => setUseReferences(e.target.checked)}
                />
                Use References
            </label>

            <RefImagesPreview images={reference_images} />

            <>
                <>Prompt : </>
                <EditableJsonTextField
                    localJson={localVideo.mediaJson}
                    field="video_edit_prompt"
                    fitHeight
                />
            </>

            <SimpleSelect
                label="Model:"
                value={model}
                options={Object.values(KlingAI.options.omni_video.model)}
                onChange={(val: string) => setModel(val as OmniModel)}
            />

            <SimpleSelect
                label="Mode:"
                value={mode}
                options={Object.values(KlingAI.options.omni_video.mode)}
                onChange={(val: string) => setMode(val as OmniMode)}
            />

            <SimpleSelect
                label="Keep Original Sound:"
                value={keepSound}
                options={Object.values(
                    KlingAI.options.omni_video.video.keep_original_sound
                )}
                onChange={(val: string) =>
                    setKeepSound(val as KeepOriginalSound)
                }
            />

            <LoadingButton
                onClick={handleGenerate}
                label="Generate"
                is_loading={generating}
            />

        </div>
    );
};

export default KlingVideoEdit;


import { useState } from "react";
import { observer } from "mobx-react-lite";
import { Button } from "react-bootstrap";
import type { SceneProps } from "../PropsGeneric";
import { EditableJsonOptionSelect } from "../MediaComponents/LocalJson/EditableJsonTextField";
import ShotDubbingPreview, {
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

const SceneDubView: React.FC<SceneProps> = observer(({ scene }) => {
    const [translatingAll, setTranslatingAll] = useState(false);
    const [dubbingAll, setDubbingAll] = useState(false);

    const MAX_CONCURRENT_TRANSLATE = 5;
    const MAX_CONCURRENT_DUB = 3;

    const translateAll = async () => {
        if (translatingAll || dubbingAll) return;

        setTranslatingAll(true);

        try {
            await runWithConcurrency(
                scene.shots_ordered,
                MAX_CONCURRENT_TRANSLATE,
                translateSub
            );
        } catch (error) {
            console.error("Translate all failed:", error);
        } finally {
            setTranslatingAll(false);
        }
    };

    const dubAll = async () => {
        if (translatingAll || dubbingAll) return;

        setDubbingAll(true);

        try {
            await runWithConcurrency(
                scene.shots_ordered,
                MAX_CONCURRENT_DUB,
                dubVideo
            );
        } catch (error) {
            console.error("Dub all failed:", error);
        } finally {
            setDubbingAll(false);
        }
    };

    return (
        <div>
            <h2>{scene.name}</h2>

            <SettingsButton
                buttons={<>
                    <EditableJsonOptionSelect
                        field="settings/seed_audio/dub_dst"
                        localJson={scene.sceneJson}
                        default_val="ru"
                        values={language_codes}
                        label="dst"
                    />

                    <Button
                        size="sm"
                        variant="outline-success"
                        onClick={translateAll}
                        disabled={translatingAll || dubbingAll}
                    >
                        Translate All
                    </Button>

                    <LoadingSpinner
                        isLoading={translatingAll}
                        asButton
                    />

                    <Button
                        size="sm"
                        variant="outline-primary"
                        onClick={dubAll}
                        disabled={translatingAll || dubbingAll}
                    >
                        Dub All
                    </Button>

                    <LoadingSpinner
                        isLoading={dubbingAll}
                        asButton
                    />


                </>}

                content={<>

                </>}
            />

            {scene.shots_ordered.map((shot) => (
                <ShotDubbingPreview
                    key={shot.path}
                    shot={shot}
                    scene={scene}
                    language_codes={language_codes}
                />
            ))}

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
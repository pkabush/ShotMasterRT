import { observer } from "mobx-react-lite";
import type { ProjectProps } from "../../PropsGeneric";
import { Button } from "react-bootstrap";
import { LocalAudio } from "../../../classes/fileSystem/LocalAudio";
import { LocalAudioComponent } from "../../MediaComponents/MediaGalleryAudio";
import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPause, faPlay } from "@fortawesome/free-solid-svg-icons";
import TabsContainer from "../../Atomic/Containers/TabsContainer";
import { VoiceOverCharactersTab } from "./Voiceover/VoiceOverCharactersTab";
import { VoiceOverLinesTab } from "./Voiceover/VoiceOverLinesTab";



export interface ScriptLine {
    scene: string;
    character: string;
    line: string;
    emotion: string;
    generation_prompt: string;
    version?: number;
}

interface LinePreviewAudioButtonProps {
    localAudio: LocalAudio;
}

export const LinePreviewAudioButton = observer<LinePreviewAudioButtonProps>(
    ({ localAudio }) => {
        const audioRef = useRef<HTMLAudioElement>(null);
        const [playing, setPlaying] = useState(false);

        const handlePause = () => {
            const audio = audioRef.current;
            if (!audio) return;

            audio.currentTime = 0;
            setPlaying(false);
        };

        return (
            <div>
                <LocalAudioComponent
                    localAudio={localAudio}
                    ref={audioRef}
                    onPlay={() => setPlaying(true)}
                    onPause={handlePause}
                    onEnded={() => setPlaying(false)}
                    style={{ display: "none" }}
                />

                <Button
                    size="sm"
                    variant="outline-light"
                    onClick={() => {
                        const audio = audioRef.current;
                        if (!audio) return;

                        if (audio.paused) {
                            void audio.play();
                        } else {
                            audio.pause();
                        }
                    }}
                >
                    <FontAwesomeIcon icon={playing ? faPause : faPlay} />
                </Button>
            </div>
        );
    }
);

export const VoiceOverView: React.FC<ProjectProps> = observer(({ project }) => {
    return (
        <TabsContainer
            tabs={{
                LINES: <VoiceOverLinesTab project={project} />,
                CHARS: <VoiceOverCharactersTab project={project} />,
            }}
        />
    );
});
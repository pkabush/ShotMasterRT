import React, { useRef, useState } from "react";
import { LocalAudio } from "../../../../classes/fileSystem/LocalAudio";
import { LocalAudioComponent } from "../../../MediaComponents/MediaGalleryAudio";

// Shared between all AudioTextPreview instances
let currentlyPlayingAudio: HTMLAudioElement | null = null;

interface AudioTextPreviewProps {
    localAudio: LocalAudio;
    label?: string;
    onPlay?: () => void;
    audioElementRef?: (element: HTMLAudioElement | null) => void;
}

const AudioTextPreview: React.FC<AudioTextPreviewProps> = ({
    localAudio,
    label,
    onPlay,
    audioElementRef,
}) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    const [progress, setProgress] = useState(0);

    const resetProgress = () => {
        setProgress(0);
    };

    const handleTimeUpdate = () => {
        const audio = audioRef.current;
        if (!audio || !audio.duration) return;

        setProgress((audio.currentTime / audio.duration) * 100);
    };

    const handlePlay = () => {
        setPlaying(true);
        currentlyPlayingAudio = audioRef.current;
    };

    const handlePause = () => {
        setPlaying(false);

        if (currentlyPlayingAudio === audioRef.current) {
            currentlyPlayingAudio = null;
        }
    };

    const handleClick = () => {
        const audio = audioRef.current;
        if (!audio) return;

        if (audio.paused) {
            // Stop the previously playing audio
            if (
                currentlyPlayingAudio &&
                currentlyPlayingAudio !== audio
            ) {
                currentlyPlayingAudio.pause();
                currentlyPlayingAudio.currentTime = 0;
            }

            audio.currentTime = 0;
            setProgress(0);

            onPlay?.(); // Notify parent when audio starts

            void audio.play();
        } else {
            audio.pause();
            audio.currentTime = 0;
            setProgress(0);
        }
    };

    return (
        <span style={{ display: "inline-flex", flexDirection: "column" }}>
            <LocalAudioComponent
                localAudio={localAudio}
                ref={element => {
                    audioRef.current = element;
                    audioElementRef?.(element);
                }}
                onPlay={handlePlay}
                onPause={handlePause}
                onEnded={() => {
                    setPlaying(false);
                    resetProgress();

                    if (currentlyPlayingAudio === audioRef.current) {
                        currentlyPlayingAudio = null;
                    }
                }}
                onTimeUpdate={handleTimeUpdate}
                style={{ display: "none" }}
            />

            <span style={{
                display: "inline-flex",
                flexDirection: "column",
                whiteSpace: "nowrap",
            }}>
                <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-decoration-none"
                    style={{
                        color: playing ? "green" : "#888",
                        fontSize: "inherit",
                        textAlign: "left",
                        whiteSpace: "nowrap",
                    }}
                    onClick={handleClick}
                    title={playing ? "Pause audio" : "Play audio"}
                >
                    {label ?? localAudio.name_no_extension}
                </button>

                <div
                    style={{
                        height: "2px",
                        width: "100%",
                        backgroundColor: "#ddd",
                        borderRadius: "2px",
                        overflow: "hidden",
                        marginTop: "2px",
                    }}
                >
                    <div
                        style={{
                            height: "100%",
                            width: `${progress}%`,
                            backgroundColor: "green",
                            transition: "width 100ms linear",
                        }}
                    />
                </div>
            </span>
        </span>
    );
};

export default AudioTextPreview;

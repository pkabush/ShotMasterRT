import React, { useEffect, useRef, useState, forwardRef } from "react";
import { observer } from "mobx-react-lite";
import { LocalVideo } from "../../classes/fileSystem/LocalVideo";

interface Props extends React.VideoHTMLAttributes<HTMLVideoElement> {
  localVideo: LocalVideo;
  playOnHover?: boolean;
}

const MediaVideo = observer(
  forwardRef<HTMLVideoElement, Props>(
    ({ localVideo, playOnHover = true, draggable = true, ...props }, forwardedRef) => {
      const [loaded, setLoaded] = useState(!!localVideo.urlObject);
      const internalVideoRef = useRef<HTMLVideoElement>(null);

      // Expose video element
      const setVideoRef = (element: HTMLVideoElement | null) => {
        internalVideoRef.current = element;

        if (typeof forwardedRef === "function") {
          forwardedRef(element);
        } else if (forwardedRef) {
          forwardedRef.current = element;
        }
      };

      useEffect(() => {
        let isMounted = true;

        const load = async () => {
          if (!localVideo.urlObject) {
            await localVideo.getUrlObject();
            if (isMounted) setLoaded(true);
          } else {
            setLoaded(true);
          }
        };

        load();

        return () => { isMounted = false; };
      }, [localVideo]);

      useEffect(() => {
        const video = internalVideoRef.current;
        if (!video || !loaded) return;

        if (props.autoPlay) {
          video.play().catch(() => {});
        } else {
          video.pause();
          video.currentTime = 0;
        }
      }, [props.autoPlay, loaded]);

      const handleMouseEnter = () => {
        const video = internalVideoRef.current;
        if (!video || props.autoPlay || !playOnHover) return;
        video.play().catch(() => {});
      };

      const handleMouseLeave = () => {
        const video = internalVideoRef.current;
        if (!video || props.autoPlay || !playOnHover) return;
        video.pause();
        video.currentTime = 0;
      };

      if (!loaded) return <div>Loading...</div>;

      return (
        <video
          src={localVideo.urlObject!}
          {...props}
          ref={setVideoRef}
          draggable={draggable}
          onDragStart={(e) => {
            e.dataTransfer.setData("LocalFilePath", localVideo.path);
          }}
          onMouseEnter={(e) => {
            props.onMouseEnter?.(e);
            handleMouseEnter();
          }}
          onMouseLeave={(e) => {
            props.onMouseLeave?.(e);
            handleMouseLeave();
          }}
          title={`
VIDEO
${localVideo.name}

Resolution: ${localVideo._width} x ${localVideo._height}
Duration: ${localVideo.duration.toFixed(2)}s
Size: ${localVideo.formattedSize}
Modified: ${localVideo.formattedLastModified}
${localVideo.lastModifiedDays} days ago
          `}
        />
      );
    }
  )
);

export default MediaVideo;
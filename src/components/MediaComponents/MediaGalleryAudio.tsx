import React, { useEffect } from 'react';
import { LocalAudio } from '../../classes/fileSystem/LocalAudio';
import { observer } from 'mobx-react-lite';

interface Props {
  localAudio: LocalAudio;
  height?: number;
  width?: number | string;
  onClick?: () => void;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
}

const MediaGalleryAudio: React.FC<Props> = ({
  localAudio,
  height = 250,
  width = 250,
  onClick,
  autoPlay = false,
  loop = false,
  muted = false,
}) => {
  return (
    <div
      className="nodrag position-relative d-inline-flex flex-column align-items-center justify-content-center"
      style={{
        height,
        width,
        cursor: 'pointer',
        paddingTop: '20px',
        paddingLeft: '5px',
        paddingRight: '5px',
        paddingBottom: '5px',
      }}
      onClick={onClick}
    >
      <div
        className="text-center text-truncate w-100"
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData('LocalFilePath', localAudio.path);
        }}
        style={{ fontSize: '0.8rem', marginBottom: '5px', cursor: 'grab' }}
        title={localAudio.name}
      >
        {localAudio.name}
      </div>

      <LocalAudioComponent
        localAudio={localAudio}
        onClick={(event) => event.stopPropagation()}
        controls
        autoPlay={autoPlay}
        loop={loop}
        muted={muted}
        style={{ width: '100%', height: '50px' }}
      />
    </div>
  );
};

export default MediaGalleryAudio;




interface LocalAudioComponentProps
  extends React.AudioHTMLAttributes<HTMLAudioElement> {
  localAudio: LocalAudio;
}

export const LocalAudioComponent = observer(
    React.forwardRef<HTMLAudioElement, LocalAudioComponentProps>(
        ({ localAudio, ...audioProps }, ref) => {
            useEffect(() => {
                localAudio.getUrlObject();
            }, [localAudio]);

            const url = localAudio.urlObject;
            if (!url) return null;

            return <audio {...audioProps} ref={ref} src={url} />;
        }
    )
);

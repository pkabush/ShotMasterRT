import type { LocalAudio } from "../classes/fileSystem/LocalAudio";
import type { LocalFile } from "../classes/fileSystem/LocalFile";
import type { LocalMedia } from "../classes/fileSystem/LocalMedia";
import type { Project } from "../classes/fileSystem/Project";

export interface LocalMediaProps {
  localMedia: LocalMedia;  
}

export interface LocalAudioProps {
  localAudio: LocalAudio;  
}

export interface LocalFileProps {
  localFile: LocalFile;
}

export interface ProjectProps {
  project: Project;
}
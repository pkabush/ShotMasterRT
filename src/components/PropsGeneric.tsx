import type { LocalAudio } from "../classes/fileSystem/LocalAudio";
import type { LocalFile } from "../classes/fileSystem/LocalFile";
import type { Project } from "../classes/Project";


export interface LocalAudioProps {
  localAudio: LocalAudio;  
}

export interface LocalFileProps {
  localFile: LocalFile;
}

export interface ProjectProps {
  project: Project;
}
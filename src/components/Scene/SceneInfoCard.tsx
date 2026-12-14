import React from "react";
import { observer } from "mobx-react-lite"; // <--- important
import EditableJsonTextField from "../MediaComponents/LocalJson/EditableJsonTextField";
import { TagsFolderContainer } from "../ReferencesView/FolderTagsContainer";
import type { LocalFolder } from "../../classes/fileSystem/LocalFolder";
import { MediaFolderGallery } from "../MediaFolder/MediaFolderGallery";
import type { SceneProps } from "../PropsGeneric";


const SceneInfoCard: React.FC<SceneProps> = observer(({ scene }) => { // <--- observer
  if (!scene.sceneJson) {
    return <div>No scene data available.</div>;
  }

  return (
    <div>
      <EditableJsonTextField localJson={scene.sceneJson} field="script" fitHeight collapsed={true} />

      <TagsFolderContainer tags={scene.references} folders={[scene.project, scene.project.artbook as LocalFolder, scene]} />

      <MediaFolderGallery mediaFolder={scene} defaultCollapsed={true} />
      <div style={{ height: "500px" }}></div>
    </div>
  );
});

export default SceneInfoCard;


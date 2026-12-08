// ArtbookView.tsx
import React from "react";
import { observer } from "mobx-react-lite";
import { Accordion, Button } from "react-bootstrap";
import TabsContainer from "../../Atomic/Containers/TabsContainer";
import { ArtbookCharacterView } from "./ArtboookCharacterView";
import { LocalFolder } from "../../../classes/fileSystem/LocalFolder";
import { Character } from "../../../classes/Artbook/Character";
import SettingsButton from "../../Atomic/SettingsButton";
import {  WorkflowTextField } from "../../MediaComponents/LocalJson/WorkflowOptionSelect";
import { Project } from "../../../classes/fileSystem/Project";
import LoadingSpinner from "../../Atomic/LoadingSpinner";
import EditableJsonTextField from "../../MediaComponents/LocalJson/EditableJsonTextField";
import { AI } from "../../../classes/AiProviders/AI_Generic";
import { WorkflowTextModelSelect } from "../../../classes/AiProviders/AI_Generic_Components";
import type { Artbook } from "../../../classes/Artbook/Artbook";



interface ArtbookViewProps {
  artbook: Artbook;
}

export const ArtbookView: React.FC<ArtbookViewProps> = observer(({ artbook }) => {

  return (
    <div style={{ padding: "1rem" }}>
      <h2 className="mb-3">Artbook</h2>
      <TabsContainer
        tabs={{
          ...Object.fromEntries(
            artbook.getType(LocalFolder).map(child => [
              child.name,
              <>
                <Button
                  variant="primary"
                  onClick={() => {
                    console.log("Add char");
                    artbook.createCharacter(child);
                  }}
                >
                  Add Character
                </Button>

                <Accordion
                  alwaysOpen={false}
                  onSelect={() => {
                    for (const char of child.getType(Character)) {
                      char.MediaFolder_results?.setSelectedMedia(null);
                    }
                  }}
                >
                  {child.getType(Character).map(character => (

                    <Accordion.Item eventKey={character.path} key={character.path} >
                      <Accordion.Header>{character.name}            </Accordion.Header>
                      <Accordion.Body className="pt-2 px-3">


                        <ArtbookCharacterView
                          character={character}
                          key={character.path}
                        />
                      </Accordion.Body>
                    </Accordion.Item >


                  ))}
                </Accordion>
              </>
            ])
          ),

          // 👇 NEW TAB
          Generation: (
            <ArtbookGenView artbook={artbook} />
          ),
        }}
      />
    </div>
  );
});


export const ArtbookGenView: React.FC<ArtbookViewProps> = observer(({ artbook }) => {
  const project = Project.getProject()



  return <div>
    <SettingsButton
      className="mb-2"
      buttons={
        <>
          {/* Stylize Image Button */}
          <button className="btn btn-sm btn-outline-success" onClick={async () => {

            const workflow = project.workflows[artbook.workflows.gen_char_names] ?? ""
            console.log("Model", workflow.model);
            const prompt = `
            SCRIPT:
            ${project.script?.text}


            ${workflow.prompt}            
            `

            const res = await AI.GenerateText({
              prompt: prompt,
              model: workflow.model!,
            })

            project.projinfo?.updateField(artbook.fields.charlist, res)

          }} >
            Generate Character Names
          </button>

          {/* Model Selector */}
          <WorkflowTextModelSelect workflowName={artbook.workflows.gen_char_names} />

          {/* Loading Spinner */}
          <LoadingSpinner isLoading={false} asButton />
        </>
      }
      content={
        <>
          <WorkflowTextField workflowName={artbook.workflows.gen_char_names} optionName={"prompt"} />
          <EditableJsonTextField localJson={project.projinfo} field={artbook.fields.charlist} />
          <Button onClick={() => {
            project.projinfo?.getField(artbook.fields.charlist).split("\n").map((char_name: string) => {
              artbook.createCharacter(artbook.characters_folder!, char_name.replace(/\s+/g, "_").replace(/[^\p{L}\p{N}_]/gu, "").replace(/^_+|_+$/g, ""))
            })
          }}>Create Characters</Button>
        </>
      }
    />


    <SettingsButton
      className="mb-2"
      buttons={
        <>
          {/* Stylize Image Button */}
          <button className="btn btn-sm btn-outline-success" onClick={async () => {

            const workflow = project.workflows[artbook.workflows.gen_location_names] ?? ""
            console.log("Model", workflow.model);
            const prompt = `
            SCRIPT:
            ${project.script?.text}

            ${workflow.prompt}            
            `
            const res = await AI.GenerateText({
              prompt: prompt,
              model: workflow.model!,
            })

            project.projinfo?.updateField(artbook.fields.location_list, res)

          }} >
            Generate Location Names
          </button>

          {/* Model Selector */}
          <WorkflowTextModelSelect workflowName={artbook.workflows.gen_location_names} />

          {/* Loading Spinner */}
          <LoadingSpinner isLoading={false} asButton />
        </>
      }
      content={
        <>
          <WorkflowTextField workflowName={artbook.workflows.gen_location_names} optionName={"prompt"} />
          <EditableJsonTextField localJson={project.projinfo} field={artbook.fields.location_list} />
          <Button onClick={() => {
            project.projinfo?.getField(artbook.fields.location_list).split("\n").map((char_name: string) => {
              artbook.createCharacter(artbook.environment_folder!, char_name.replace(/\s+/g, "_").replace(/[^\p{L}\p{N}_]/gu, "").replace(/^_+|_+$/g, ""))
            })
          }}>Create Locations</Button>

          <Button variant="success" onClick={() => {
            artbook.generateMissingVariationDescriptions(artbook.environment_folder!)
          }}> Generate Missing</Button>
        </>
      }
    />




  </div>;
});



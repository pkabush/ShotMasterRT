
import type { Shot } from "../../../../../classes/Shot";
import { observer } from "mobx-react-lite";
import SettingsButton from "../../../../Atomic/SettingsButton";
import { WorkflowOptionSelect } from "../../../../MediaComponents/LocalJson/WorkflowOptionSelect";
import LoadingSpinner from "../../../../Atomic/LoadingSpinner";
import { LocalImage } from "../../../../../classes/fileSystem/LocalImage";
import { GoogleAI } from "../../../../../classes/AiProviders/Providers/GoogleAI";
import type { LocalFolder } from "../../../../../classes/fileSystem/LocalFolder";
import EditableJsonTextField, { EditableJsonToggleButton} from "../../../../MediaComponents/LocalJson/EditableJsonTextField";
import { AI } from "../../../../../classes/AiProviders/AI_Generic";
import { WorkflowImageModelSelect } from "../../../../../classes/AiProviders/AI_Generic_Components";
import { Button } from "react-bootstrap";
import { getPrevisJsonForStoryboard } from "./PrevisV2/Previs_Actions";

interface Props {
    shot: Shot;
    use_shots_json?: boolean;
}

const wf_name = "shot_previs_generate_storyboard"
const wf_loading = `${wf_name}/loading`


const use_prev_shot_field = `workflows/${wf_name}/use_prev_shot_field`
const get_use_prev_shot = (shot: Shot | null) => {
    if (!shot) return false;
    return shot.shotJson?.getField(use_prev_shot_field);
}
const UsePrevShotToggle: React.FC<Props> = observer(({ shot }) => {
    return <>{shot.prevShot &&
        <EditableJsonToggleButton localJson={shot.shotJson} field={use_prev_shot_field} label="Use Prev Shot" default_val={false} />
    }</>;
})

// Prompt
const wf_prompt_field = `workflows/${wf_name}/prompt`
const wf_prompt_field_prev = `workflows/${wf_name}/prompt_prev`
const PromptField: React.FC<Props> = observer(({ shot }) => {
    return <>
        <EditableJsonTextField localJson={shot.scene.project.projinfo} field={get_use_prev_shot(shot) ? wf_prompt_field_prev : wf_prompt_field} />
    </>;
})
const get_prompt = (shot: Shot): string => {
    return shot.scene.project.projinfo?.getField(get_use_prev_shot(shot) ? wf_prompt_field_prev : wf_prompt_field);
}

const storyboard_comment_field = `previs/storyboard_comment`
const get_storyboard_comment = (shot: Shot): string => {
    return shot.shotJson?.getField(storyboard_comment_field) ?? "";
}




const component: React.FC<Props> = observer(({ shot }) => {
    const loading = shot.shotJson?.getField(wf_loading) ?? false;
    const project = shot.scene.project;

    return <div>
        <SettingsButton
            className="mb-2"
            buttons={
                <>
                    <button className="btn btn-sm btn-outline-success"
                        onClick={async () => {
                            console.log("Generate Staging Dscription");
                            Action_Previs_Generate_Storyboard(shot);
                        }} >
                        Generate Storyboard
                    </button>

                    <WorkflowImageModelSelect workflowName={wf_name} />

                    <WorkflowOptionSelect
                        project={project}
                        workflowName={wf_name}
                        optionName="aspect_ratio"
                        values={Object.values(GoogleAI.options.aspect_ratios)}
                        defaultValue={GoogleAI.options.aspect_ratios.r9x16}
                    />

                    <WorkflowOptionSelect
                        project={project}
                        workflowName={wf_name}
                        optionName="resolution"
                        values={Object.values(GoogleAI.options.resolution)}
                        defaultValue={GoogleAI.options.resolution.none}
                    />

                    <UsePrevShotToggle shot={shot} />

                    {get_use_prev_shot(shot) && (!shot.prevShot?.first_frame) &&
                        <Button size="sm" variant="danger"      >
                            No Image Found
                        </Button>
                    }

                    <EditableJsonToggleButton localJson={shot.shotJson} field="previs/show_storyboard_comment" label="Comment" default_val={false} />


                    <LoadingSpinner isLoading={loading} asButton />

                </>
            }
            content={
                <>
                    <PromptField shot={shot} />


                </>
            }
        />

        {shot.shotJson?.getField("previs/show_storyboard_comment") &&
            <EditableJsonTextField localJson={shot.shotJson} field={storyboard_comment_field} collapsed />
        }

    </div >
})

export async function Action_Previs_Generate_Storyboard(shot: Shot) {
    shot.shotJson?.updateField(wf_loading, true);

    try {
        const workflow = shot.scene.project.workflows[wf_name];
        const refs = shot.references?.active_images ?? [];

        const descriptions = refs
            .map((ref, index) => {
                const description = ref.mediaJson?.getField("description")
                if (!description) return null;
                return `@Image${index + 1 + get_use_prev_shot(shot) ? 1 : 0} : 
${description}

            `
            }).filter(Boolean)
            .join("\n\n");

        //console.log(refs, descriptions);
        //console.log(descriptions.replace(/\\n/g, "\n"));


        // CREATE Messages
        const messages = get_use_prev_shot(shot) ? [
            ...refs,
            descriptions,
            "Описание шотов прошлой сцены сцены:",
            //shot.prevShot?.shotJson?.getField("previs_json") as string,
            //previsJsonCopy,
            getPrevisJsonForStoryboard(shot.prevShot!) ?? "",

            `@image1 - раскадровка прошлой сцены:           

            ----------------------------------------------------
            
            Твоя текущая задача:

            `,
            shot.prevShot?.first_frame ?? "",
            get_prompt(shot) ?? "",
            `
                      
            
            Описания шотов для текущей сцены:`,
            //shot.shotJson?.data.previs_json as string
            getPrevisJsonForStoryboard(shot) ?? "",
            get_storyboard_comment(shot) ?? "",

        ] : [
            ...refs,
            "Описания шотов:",
            //shot.shotJson?.data.previs_json as string,
            getPrevisJsonForStoryboard(shot) ?? "",
            get_prompt(shot) ?? "",
            //"Сценарий:",
            //shot.shotJson?.data.previs_script as string,
            get_storyboard_comment(shot) ?? "",
        ]
        console.log("SPLIT MESSAGES:", messages);

        const model = workflow.model;
        const aspect_ratio = workflow.aspect_ratio;
        const resolution = workflow.resolution;

        const res = await AI.sendMessages(
            messages,
            workflow.model,
            workflow.aspect_ratio,
            workflow.resolution,
        );

        const localImage: LocalImage | null =
            await GoogleAI.saveResultImage(
                res,
                shot.MediaFolder_results as LocalFolder,
            );

        if (localImage) {
            // Save Generation Info
            localImage?.mediaJson?.updateField("geninfo", {
                workflow: "generate_storyboard",
                model,
                aspect_ratio,
                resolution,
            })
        }


        return localImage;
    } finally {
        shot.shotJson?.updateField(wf_loading, false);
    }
}

export const WF_Previs_GenerateStoryboard = {
    wf_name,
    wf_loading,
    component,
}







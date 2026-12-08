import { observer } from "mobx-react-lite";
import type { Shot } from "../../../../classes/Shot";
import SettingsButton from "../../../Atomic/SettingsButton";
import { WorkflowTextField } from "../../../MediaComponents/LocalJson/WorkflowOptionSelect";
import LoadingSpinner from "../../../Atomic/LoadingSpinner";
import EditableJsonTextField from "../../../MediaComponents/LocalJson/EditableJsonTextField";
import { SeedanceAI } from "../../../../classes/AiProviders/Providers/Byteplus";
import { AI } from "../../../../classes/AiProviders/AI_Generic";
import { WorkflowTextModelSelect } from "../../../../classes/AiProviders/AI_Generic_Components";

const wf_name = "shot_ask_generation_duration"
const wf_output = `${wf_name}/output`
const wf_loading = `${wf_name}/loading`

interface Props {
    shot: Shot;
}

export const WF_ShotAskGenerationDuration = {
    wf_name,
    wf_output,
    wf_loading,
    run: ActionAskGenerationDuration
}



export const ShotAskGenerationDuration: React.FC<Props> = observer(({ shot }) => {

    const loading = shot.shotJson?.getField(wf_loading) ?? false;

    return <div>
        <SettingsButton
            className="mb-2"
            buttons={
                <>
                    <button className="btn btn-sm btn-outline-success"
                        onClick={async () => { ActionAskGenerationDuration(shot); }} >
                        Ask Duration
                    </button>

                    {/* Model Selector */}
                    <WorkflowTextModelSelect workflowName={wf_name} />
                    <LoadingSpinner isLoading={loading} asButton />
                </>
            }
            content={
                <>
                    <WorkflowTextField workflowName={wf_name} optionName={"prompt"} />
                    <EditableJsonTextField localJson={shot.shotJson} field={wf_output} />
                </>
            }
        />
    </div>;
});


export async function ActionAskGenerationDuration(shot: Shot) {
    const project = shot.scene.project;
    shot.shotJson?.updateField(wf_loading, true);

    try {
        const workflow = shot.scene.project.workflows[wf_name];

        const prompt = `
        ${workflow.prompt ?? ""}

        Generation Description:
        ${shot.shotJson?.data.description}

        Shotlist:
        ${shot.shotJson?.data.shot_generate_shotlist.output}
`;

        const model = project.workflows[wf_name].model;

        const res = await AI.GenerateText({
            prompt,
            model,
        });

        await shot.shotJson!.updateField(wf_output, res);

        try {
            const duration = res?.split("\n")[0];
            if (
                duration &&
                Object.values(SeedanceAI.options.video.duration).includes(duration)
            ) {
                project.projinfo?.updateField("workflows/seedance_gen_video/duration", duration);
            }
        } catch (e) {
            console.log("Could not Extract Duration from response", e)
        }

    } finally {
        shot.shotJson?.updateField(wf_loading, false);
    }
}
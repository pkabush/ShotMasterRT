import { observer } from "mobx-react-lite";
import { Badge, Button, Card, CloseButton, Col, Stack } from "react-bootstrap";
import EditableJsonTextField, { EditableJsonToggleField } from "../../MediaComponents/LocalJson/EditableJsonTextField";
import SettingsButton from "../../Atomic/SettingsButton";
import { WorkflowOptionSelect } from "../../MediaComponents/LocalJson/WorkflowOptionSelect";
import LoadingSpinner from "../../Atomic/LoadingSpinner";
import { GoogleAI } from "../../../classes/AiProviders/Providers/GoogleAI";
import { useProject } from "../../../contexts/ProjectContext";
import type { Character } from "../../../classes/Artbook/Character";
import DropArea from "../../Atomic/DropArea";
import { TagsFolderContainer } from "../../ReferencesView/FolderTagsContainer";
import { WorkflowImageModelSelect } from "../../../classes/AiProviders/AI_Generic_Components";

interface CharVariationViewProps {
    character: Character;
    variationName: string;
    onClose: () => void;
}

export const CharVariationView: React.FC<CharVariationViewProps> = observer(({
    character,
    variationName,
    onClose
}) => {
    const { project } = useProject();

    return (
        <div className="mx-2">
            <Stack direction="horizontal" gap={3}>
                <h2>
                    <Badge bg="secondary">{variationName}</Badge>
                </h2>

                <Button
                    onClick={() => character.deleteVariation(variationName)}
                    className="ms-auto"
                    variant="danger"
                    size="sm"
                >
                    DELETE
                </Button>

                <CloseButton onClick={onClose} />
            </Stack>

            <SettingsButton
                className="mb-2"
                buttons={
                    <>
                        <button
                            className="btn btn-sm btn-outline-success"
                            onClick={() => character.generateLook(variationName)}
                        >
                            Generate Image
                        </button>

                        <WorkflowImageModelSelect workflowName={character.workflows.generate_variation_image} />

                        <WorkflowOptionSelect
                            workflowName={character.workflows.generate_variation_image}
                            optionName="aspect_ratio"
                            values={Object.values(GoogleAI.options.aspect_ratios)}
                            defaultValue={GoogleAI.options.aspect_ratios.r16x9}
                        />

                        <LoadingSpinner
                            isLoading={character.generating_variations.includes(variationName)}
                            asButton
                        />
                    </>
                }
                content={
                    <>
                        {false && <EditableJsonToggleField localJson={character.charJson} field={character.use_script_field} label="use_script" />}
                        <EditableJsonTextField
                            localJson={project!.projinfo}
                            field={`workflows/${character.workflows.generate_variation_image}_${character.parentFolder?.name}/prompt`}
                            fitHeight
                        />
                    </>
                }
            />

            <EditableJsonTextField
                localJson={character.charJson}
                field={`variations/${variationName}/prompt`}
            />

            <TagsFolderContainer tags={character.references} folders={[character,project!]} />

            <Button
                onClick={() => character.setVariationImage(variationName)}
                variant="primary"
                size="sm"
            >
                USE Picked Image
            </Button>

        </div>
    );
});



interface AddVariationCardProps {
    character: Character;
}

export const AddVariationCard: React.FC<AddVariationCardProps> = ({ character }) => {
    return (
        <Col xs={8} md={3} lg={2} style={{ marginBottom: "1rem" }}>
            <Card
                style={{ cursor: "pointer", width: "100px" }}
            >
                <DropArea
                    height={'150px'}
                    width={"100%"}
                    onDropFiles={(files) => {
                        console.log("test", files);
                        // future: character.addVariationFromFiles(files)
                    }}
                />

                <Card.Body>
                    <Stack direction="horizontal" gap={1}>
                        <Button variant="success" onClick={() => character.addVariation()}>
                            Add Look
                        </Button>

                        {false && (<>
                            <Button
                                variant="outline-secondary"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    character.log();
                                }}
                            >
                                LOG
                            </Button>

                            <Button
                                variant="danger"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    character.log();
                                }}
                            >
                                Delete
                            </Button>
                        </>
                        )}

                    </Stack>
                </Card.Body>
            </Card>
        </Col>
    );
};
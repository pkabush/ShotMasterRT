import React, { useCallback } from "react";
import { observer } from "mobx-react-lite";
import { Task } from "../../../classes/Task";
import SimpleButton from "../../Atomic/SimpleButton";
import LoadingSpinner from "../../Atomic/LoadingSpinner";
import { MediaPreviewSmall } from "../../MediaComponents/MediaPreviewSmall";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { MenuItemIcon } from "../../MediaFolder/MediaFolderGallery";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClipboard, faDownload, faTrashCan, faVideo } from "@fortawesome/free-solid-svg-icons";
import { toJS } from "mobx";
import { Badge, Button } from "react-bootstrap";
import { SeedanceAI } from "../../../classes/AiProviders/Providers/Byteplus";
import { ai_providers } from "../../../classes/AiProviders/AI_provider";

interface Props {
    task: Task;
    show_path?: boolean;
}

const statusColors: Record<string, string> = {
    pending: "orange",
    submitted: "gray",
    processing: "orange",
    running: "orange",
    succeed: "green",
    succeeded: "green",
    failed: "red",
};

const TaskInfoCard: React.FC<Props> = observer(({ task, show_path = false }) => {
    const status = task.status;
    const color = statusColors[status] ?? "gray";

    const loading = ["pending", "running", "processing"].includes(status);
    const url = task.data?.url;

    const onDelete = useCallback(() => {
        if (window.confirm(`Delete task ${task.id}?`)) { task.delete(); }
    }, [task])

    return (
        <ContextMenu.Root>
            <ContextMenu.Trigger>

                <div className="card mb-0"
                    title={`
${task.id}
${task.data.provider} ${task.data?.geninfo?.draft ? "Draft Task" : ""}
${task.data.cost ? `${task.data.cost.toFixed(2)}$` : task.data.cost == null ? "unknown cost" : "0.00$"}

  Status:
${task.data.status}
  Status Message:
${task.data.status_message ?? "No status message"}                        
                        `}
                >
                    <div className="card-body d-flex align-items-center justify-content-between py-0">
                        {/* Left side: circle + id + status */}
                        <div className="d-flex align-items-center gap-2">
                            <div
                                style={{
                                    width: 12,
                                    height: 12,
                                    minWidth: 12,
                                    flexShrink: 0,
                                    borderRadius: "50%",
                                    backgroundColor: color,
                                }}
                            />

                            {show_path && (
                                <span
                                    className="text-muted"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => { task.navigate(); }}
                                >
                                    {task.tasksJson.dataJson?.parentFolder!.path!}/
                                </span>
                            )}

                            <span className="fw-bold text-nowrap">{task.id}</span>
                            <span className="text-muted me-2">{task.data.provider}</span>
                            <span className="text-muted">{status}</span>



                            {task.data.provider === ai_providers.ALIBABA && <>
                                {task.data.status_message && <span className="text-danger">{task.data.status_message}</span>}
                                {url && !task.result && <video controls width={160} src={url} />}
                            </>}
                            {/**RESULTS PREVIEW */}
                            {task.result && (
                                <MediaPreviewSmall media={task.result} />
                            )}



                        </div>

                        {/* Right side: buttons */}
                        <div className="d-flex gap-0">
                            <span className="text-muted me-2">{task._status_log}</span>

                            {task.data.cost && <>
                                <Badge bg="outline-secondary" style={{ fontSize: "16px", color: "#6e9e77" }}>
                                    {task.data.cost.toFixed(2)}$
                                </Badge>
                            </>}


                            {(task?.data?.geninfo?.draft) &&
                                <Button size="sm" variant="outline-success"
                                    onClick={() => renderDraft(task)}
                                > Draft </Button>
                            }

                            {/**
                            {url && <Button size="sm" variant="outline-success" onClick={async () => {
                                window.open(url, "_blank", "noopener,noreferrer")
                            }}><FontAwesomeIcon icon={faDownload} /></Button>}
                            */}

                            <SimpleButton
                                label="Check Status"
                                className="btn-outline-primary btn-sm rounded-0 text-nowrap"
                                onClick={() => { task.check_status(); }}
                            />


                            {false && <LoadingSpinner isLoading={task.is_checking_status} asButton />}
                            <LoadingSpinner isLoading={loading} asButton />



                        </div>

                    </div>
                </div>
            </ContextMenu.Trigger>

            <ContextMenu.Portal>
                <ContextMenu.Content className="ContextMenuContent">

                    {task.result && (
                        <ContextMenu.Item className="ContextMenuItem warning" onClick={() => { task.result?.copyToClipboard() }}>
                            <MenuItemIcon><FontAwesomeIcon icon={faClipboard} /></MenuItemIcon>
                            Copy
                        </ContextMenu.Item>
                    )}

                    <ContextMenu.Item className="ContextMenuItem" onClick={() => { console.log({ task: toJS(task), data: toJS(task.data) }); }}>
                        <MenuItemIcon><FontAwesomeIcon icon={faClipboard} /></MenuItemIcon>
                        Log
                    </ContextMenu.Item>

                    {/**
                    { url && <ContextMenu.Item className="ContextMenuItem success" onClick={() => {
                        window.open(url, "_blank", "noopener,noreferrer")
                    }}>
                        <MenuItemIcon><FontAwesomeIcon icon={faDownload} /></MenuItemIcon>
                        Download 
                    </ContextMenu.Item>}
                     */}

                    {url && <ContextMenu.Item className="ContextMenuItem success" onClick={() => {
                        task.downloadResults();
                    }}>
                        <MenuItemIcon><FontAwesomeIcon icon={faDownload} /></MenuItemIcon>
                        Download
                    </ContextMenu.Item>}




                    <ContextMenu.Item className="ContextMenuItem danger" onClick={onDelete}>
                        <MenuItemIcon><FontAwesomeIcon icon={faTrashCan} /></MenuItemIcon>
                        Delete
                    </ContextMenu.Item>

                    {(task?.data?.geninfo?.draft) &&

                        <ContextMenu.Item className="ContextMenuItem warning"
                            onClick={() => renderDraft(task)}
                        >
                            <MenuItemIcon><FontAwesomeIcon icon={faVideo} /></MenuItemIcon>
                            Draft To Final Version
                        </ContextMenu.Item>}

                </ContextMenu.Content>
            </ContextMenu.Portal>

        </ContextMenu.Root>
    );
});

export default TaskInfoCard;


const renderDraft = async (task: Task) => {
    console.log(task.data.geninfo.model, task.data.id);

    const result = await SeedanceAI.renderDraft({
        draft_id: task.data.id,
        model: task.data.geninfo.model,
        generate_audio: task.data.geninfo.generate_audio,
    });

    if (!result) return;

    task.tasksJson.addTask(result.id, {
        provider: ai_providers.BD,
        geninfo: {
            draft_id: task.data.id,
            model: task.data.geninfo.model,
        }
    });
};
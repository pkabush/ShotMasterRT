import React from "react";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { LocalAudio } from "../../../../classes/fileSystem/LocalAudio";

interface AudioLineVersionContextMenuProps {
    localAudio: LocalAudio;
    onSelect: (audio: LocalAudio) => void;
    onDelete: (audio: LocalAudio) => void;
    children: React.ReactNode;
}

const AudioLineVersionContextMenu: React.FC<AudioLineVersionContextMenuProps> = ({
    localAudio,
    onSelect,
    onDelete,
    children,
}) => {
    return (
        <ContextMenu.Root>
            <ContextMenu.Trigger asChild>
                {children}
            </ContextMenu.Trigger>

            <ContextMenu.Portal>
                <ContextMenu.Content
                    className="bg-dark border border-secondary rounded shadow p-1"
                    style={{
                        minWidth: 140,
                        zIndex: 9999,
                    }}
                >
                    <ContextMenu.Item
                        className="px-3 py-2 text-light"
                        style={{ cursor: "pointer", outline: "none" }}
                        onSelect={() => onSelect(localAudio)}
                    >
                        Select
                    </ContextMenu.Item>

                    <ContextMenu.Item
                        className="px-3 py-2 text-light"
                        style={{ cursor: "pointer", outline: "none" }}
                        onSelect={() => void localAudio.copyToClipboard()}
                    >
                        Copy
                    </ContextMenu.Item>

                    <ContextMenu.Separator className="border-top border-secondary my-1" />

                    <ContextMenu.Item
                        className="px-3 py-2 text-danger"
                        style={{ cursor: "pointer", outline: "none" }}
                        onSelect={() => onDelete(localAudio)}
                    >
                        Delete
                    </ContextMenu.Item>
                </ContextMenu.Content>
            </ContextMenu.Portal>
        </ContextMenu.Root>
    );
};

export default AudioLineVersionContextMenu;

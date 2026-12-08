import React from "react";
import { observer } from "mobx-react-lite";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faClipboard,
    faTrashCan,
    faChevronRight,
    faPlay,
} from "@fortawesome/free-solid-svg-icons";

import { MenuItemIcon } from "../../../MediaFolder/MediaFolderGallery";
import type { LocalAudio } from "../../../../classes/fileSystem/LocalAudio";
import type { CharacterDescription } from "./VoiceOverCharactersTab";

interface ScriptCharacterContextMenuProps {
    item: CharacterDescription;
    audios: LocalAudio[];
    onSelectVersion?: (audio: LocalAudio) => void;
}

const ScriptCharacterContextMenu: React.FC<ScriptCharacterContextMenuProps> =
    observer(({ item, audios, onSelectVersion }) => {
        return (
            <ContextMenu.Portal>
                <ContextMenu.Content className="ContextMenuContent">

                    <ContextMenu.Item
                        className="ContextMenuItem"
                        onSelect={() => console.log(item)}
                    >
                        <MenuItemIcon>
                            <FontAwesomeIcon icon={faClipboard} />
                        </MenuItemIcon>
                        Log character
                    </ContextMenu.Item>

                    {audios.length > 0 && (
                        <ContextMenu.Sub>
                            <ContextMenu.SubTrigger className="ContextMenuItem">
                                <MenuItemIcon>
                                    <FontAwesomeIcon icon={faPlay} />
                                </MenuItemIcon>

                                Audio versions ({audios.length})

                                <div style={{ marginLeft: "auto" }}>
                                    <FontAwesomeIcon icon={faChevronRight} />
                                </div>
                            </ContextMenu.SubTrigger>

                            <ContextMenu.Portal>
                                <ContextMenu.SubContent className="ContextMenuSubContent">
                                    {audios.map((audio, index) => {
                                        const version = Number(
                                            audio.name_no_extension.split("_v").pop()
                                        );

                                        return (
                                            <ContextMenu.Item
                                                key={audio.name_no_extension}
                                                className="ContextMenuItem"
                                                onSelect={() =>
                                                    onSelectVersion?.(audio)
                                                }
                                            >
                                                <MenuItemIcon>
                                                    <FontAwesomeIcon icon={faPlay} />
                                                </MenuItemIcon>

                                                Version {version || index + 1}

                                                {version === (item.version ?? audios.length) && " ✓"}
                                            </ContextMenu.Item>
                                        );
                                    })}
                                </ContextMenu.SubContent>
                            </ContextMenu.Portal>
                        </ContextMenu.Sub>
                    )}

                    <ContextMenu.Separator className="ContextMenuSeparator" />

                    <ContextMenu.Item
                        className="ContextMenuItem danger"
                        onSelect={() => console.log("delete character", item)}
                    >
                        <MenuItemIcon>
                            <FontAwesomeIcon icon={faTrashCan} />
                        </MenuItemIcon>
                        Delete character
                    </ContextMenu.Item>

                </ContextMenu.Content>
            </ContextMenu.Portal>
        );
    });

interface ScriptCharacterContextMenuWrapperProps {
    item: CharacterDescription;
    audios: LocalAudio[];
    children: React.ReactNode;
    onSelectVersion?: (audio: LocalAudio) => void;
}

export const ScriptCharacterContextMenuWrapper: React.FC<ScriptCharacterContextMenuWrapperProps> =
    observer(({ item, audios, children, onSelectVersion }) => (
        <ContextMenu.Root>
            <ContextMenu.Trigger asChild>
                {children}
            </ContextMenu.Trigger>

            <ScriptCharacterContextMenu
                item={item}
                audios={audios}
                onSelectVersion={onSelectVersion}
            />
        </ContextMenu.Root>
    ));

export default ScriptCharacterContextMenu;
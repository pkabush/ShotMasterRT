
import React from 'react';
import { observer } from 'mobx-react-lite';
import { Accordion } from 'react-bootstrap';
import * as ContextMenu from '@radix-ui/react-context-menu';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClipboard, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import type { Project } from '../../../classes/fileSystem/Project';
import { ModularScript, ScriptMaster } from '../../../classes/ScriptMaster';
import { CollapsibleAccordionCard } from '../../Atomic/Containers/CollapsibleContainer';
import SimpleButton from '../../Atomic/SimpleButton';
import { MenuItemIcon } from '../../MediaFolder/MediaFolderGallery';



type ScriptMasterAccordionProps = {
    project: Project;
};

const ScriptMasterAccordion: React.FC<ScriptMasterAccordionProps> = observer(({ project }) => {

    const scriptmaster = project.getType(ScriptMaster)[0];

    if (!scriptmaster) return null;

    const openScript = (script: ModularScript, subPath = '') => {
        project.setView({ type: 'scriptmaster' });
        project.setSelectedPath(script.path);
        project.setSelectedSubPath(subPath);
    };

    return (
        <CollapsibleAccordionCard
            label="Scripts"
            headerExtra={
                <SimpleButton
                    label="+"
                    onClick={() => scriptmaster.createScript()}
                />
            }
            openColor="#a54797"
            closedColor="#603858"
        >
            <div>
                <Accordion style={{ marginLeft: '10px' }}>
                    {scriptmaster.children.map((_script) => {

                        const script = _script as ModularScript;

                        return (
                            <ContextMenu.Root key={script.path}>
                                <ContextMenu.Trigger>
                                    <CollapsibleAccordionCard
                                        label={script.name}
                                        onToggle={() => openScript(script)}
                                    >
                                        <Accordion style={{ marginLeft: '10px' }}>
                                            {Object.entries(script.episodeLists).map(
                                                ([episodeListName]) => {

                                                    return (
                                                        <ContextMenu.Root
                                                            key={`${script.path}#${episodeListName}`}
                                                        >
                                                            <ContextMenu.Trigger>
                                                                <CollapsibleAccordionCard
                                                                    label={episodeListName}
                                                                    onToggle={() =>
                                                                        openScript(script, episodeListName)
                                                                    }
                                                                >
                                                                    <Accordion
                                                                        style={{ marginLeft: '10px' }}
                                                                    >
                                                                        {Object.entries(
                                                                            script.getEpisodes(episodeListName)
                                                                        ).map(([episodeName]) => {

                                                                            return (
                                                                                <ContextMenu.Root
                                                                                    key={`${script.path}#${episodeListName}/${episodeName}`}
                                                                                >
                                                                                    <ContextMenu.Trigger>
                                                                                        <CollapsibleAccordionCard
                                                                                            label={episodeName}
                                                                                            onToggle={() =>
                                                                                                openScript(
                                                                                                    script,
                                                                                                    `${episodeListName}/${episodeName}`
                                                                                                )
                                                                                            }
                                                                                        >
                                                                                        </CollapsibleAccordionCard>
                                                                                    </ContextMenu.Trigger>

                                                                                    <ContextMenu.Portal>
                                                                                        <ContextMenu.Content className="ContextMenuContent">
                                                                                            <ContextMenu.Item
                                                                                                className="ContextMenuItem"
                                                                                                onClick={() =>
                                                                                                    openScript(
                                                                                                        script,
                                                                                                        `${episodeListName}/${episodeName}`
                                                                                                    )
                                                                                                }
                                                                                            >
                                                                                                <MenuItemIcon>
                                                                                                    <FontAwesomeIcon icon={faClipboard} />
                                                                                                </MenuItemIcon>
                                                                                                Open Episode
                                                                                            </ContextMenu.Item>
                                                                                        </ContextMenu.Content>
                                                                                    </ContextMenu.Portal>
                                                                                </ContextMenu.Root>
                                                                            );
                                                                        })}
                                                                    </Accordion>
                                                                </CollapsibleAccordionCard>
                                                            </ContextMenu.Trigger>

                                                            <ContextMenu.Portal>
                                                                <ContextMenu.Content className="ContextMenuContent">
                                                                    <ContextMenu.Item
                                                                        className="ContextMenuItem"
                                                                        onClick={() =>
                                                                            openScript(script, episodeListName)
                                                                        }
                                                                    >
                                                                        <MenuItemIcon>
                                                                            <FontAwesomeIcon icon={faClipboard} />
                                                                        </MenuItemIcon>
                                                                        Open Episode List
                                                                    </ContextMenu.Item>

                                                                    <ContextMenu.Item
                                                                        className="ContextMenuItem danger"
                                                                        onClick={() => { }}
                                                                    >
                                                                        <MenuItemIcon>
                                                                            <FontAwesomeIcon icon={faTrashCan} />
                                                                        </MenuItemIcon>
                                                                        Delete
                                                                    </ContextMenu.Item>
                                                                </ContextMenu.Content>
                                                            </ContextMenu.Portal>
                                                        </ContextMenu.Root>
                                                    );
                                                }
                                            )}
                                        </Accordion>
                                    </CollapsibleAccordionCard>
                                </ContextMenu.Trigger>

                                <ContextMenu.Portal>
                                    <ContextMenu.Content className="ContextMenuContent">
                                        <ContextMenu.Item
                                            className="ContextMenuItem"
                                            onClick={() => openScript(script)}
                                        >
                                            <MenuItemIcon>
                                                <FontAwesomeIcon icon={faClipboard} />
                                            </MenuItemIcon>
                                            Open
                                        </ContextMenu.Item>

                                        <ContextMenu.Item
                                            className="ContextMenuItem"
                                            onClick={() => script.log()}
                                        >
                                            <MenuItemIcon>
                                                <FontAwesomeIcon icon={faClipboard} />
                                            </MenuItemIcon>
                                            Log
                                        </ContextMenu.Item>

                                        <ContextMenu.Item
                                            className="ContextMenuItem danger"
                                            onClick={() => script.delete()}
                                        >
                                            <MenuItemIcon>
                                                <FontAwesomeIcon icon={faTrashCan} />
                                            </MenuItemIcon>
                                            Delete
                                        </ContextMenu.Item>
                                    </ContextMenu.Content>
                                </ContextMenu.Portal>
                            </ContextMenu.Root>
                        );
                    })}
                </Accordion>
            </div>
        </CollapsibleAccordionCard>
    );
});

export default ScriptMasterAccordion;

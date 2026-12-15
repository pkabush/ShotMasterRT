import React, { useState } from "react";
import { observer } from "mobx-react-lite";

import { Button, Stack } from "react-bootstrap";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy } from "@fortawesome/free-solid-svg-icons";
import type { Project } from "../../../classes/fileSystem/Project";
import SimpleButton from "../../Atomic/SimpleButton";
import EditableJsonTextField, { EditableJsonToggleField } from "../../MediaComponents/LocalJson/EditableJsonTextField";

import type { Provider } from "../../../classes/AiProviders/CostTracker";
import { StringEditField } from "./StringEditField";
import { ProjectPicker } from "../../MenuBar/ProjectPicker/ProjectPicker";

interface SettingsViewProps {
  project: Project;
}

export const SettingsView: React.FC<SettingsViewProps> = observer(({ project }) => {
  const { userSettingsDB } = project;
  if (!userSettingsDB) return null;

  const [showKeys, setShowKeys] = useState(false);

  return (
    <div style={{ padding: 20 }} className="user-select-none">
      <h3 onClick={() => { project.log() }}>Settings</h3>

      <ProjectPicker project={project} />
      <br/>

      {false && <>
        <StringEditField
          label="Username"
          value={userSettingsDB.data.username || ""}
          onChange={async (newValue) => {
            await userSettingsDB.update(data => { data.username = newValue; });
          }}
        />

        <SimpleButton onClick={() => { project.log() }} label="LOG Project" />
        <SimpleButton onClick={() => { project.download_asset("assets/server.exe", "server.exe") }} label="Download Server (Windows)" />
        <SimpleButton onClick={() => { project.download_asset("assets/server.zip", "server.zip") }} label="Download Server (MacOS)" />
      </>}

      {false && <EditableJsonToggleField localJson={project.projinfo} field={"debug_log"} default_val={false} label="Debug_log" />}

      <EditableJsonTextField localJson={project.projinfo} field="project_path" fitHeight />


      <SimpleButton onClick={() => { project.download_asset("assets/Shotmaster_import.Lua", "Shotmaster_import.Lua") }} label="Download Resolve LuaScript" />




      {false && <>
        <h4>API Keys</h4>
        <SimpleButton
          onClick={() => setShowKeys(v => !v)}
          label={showKeys ? "Hide API Keys" : "Show API Keys"}
        />
        <div style={{
          filter: showKeys ? "none" : "blur(6px)",
          pointerEvents: showKeys ? "auto" : "none",
          transition: "filter 0.2s ease",
        }}>
          <StringEditField
            label="GPT API Key"
            value={userSettingsDB.data.api_keys.GPT_API_KEY || ""}
            onChange={async (newValue) => {
              await userSettingsDB.update(data => { data.api_keys.GPT_API_KEY = newValue; });
            }}
          />

          <StringEditField
            label="Google API Key"
            value={userSettingsDB.data.api_keys.Google_API_KEY || ""}
            onChange={async (newValue) => {
              await userSettingsDB.update(data => { data.api_keys.Google_API_KEY = newValue; });
            }}
          />


          <StringEditField
            label="Kling API Key"
            value={userSettingsDB.data.api_keys.Kling_Api_Key || ""}
            onChange={async (newValue) => {
              await userSettingsDB.update(data => { data.api_keys.Kling_Api_Key = newValue; });
            }}
          />

          <StringEditField
            label="Seedance API KEY"
            value={userSettingsDB.data.api_keys.BP_API_KEY || ""}
            onChange={async (newValue) => {
              await userSettingsDB.update(data => { data.api_keys.BP_API_KEY = newValue; });
            }}
          />


          <StringEditField
            label="HOPSHOT API KEY"
            value={userSettingsDB.data.api_keys.HOPSHOT_API_KEY || ""}
            onChange={async (newValue) => {
              await userSettingsDB.update(data => { data.api_keys.HOPSHOT_API_KEY = newValue; });
            }}
          />
        </div>
      </>}





      <>
        <br />
        To use Lua Script paste it to:
        <br />
        C:\Users\USERNAME\AppData\Roaming\Blackmagic Design\DaVinci Resolve\Support\Fusion\Scripts\Utility
        <br />
        Also you can add shortcut to it - for example "H" is free
      </>



      <Stack direction="horizontal" gap={1}>
        <h4 className="mt-4" onClick={() => {
          project.costTracker?.log();
        }}>Billing</h4>

        <Button onClick={() => {
          project.costTracker?.getUsage(project.userSettingsDB.data.username, project.name);
        }}
          variant="outline-secondary"
          size="sm"
          className="mt-4 d-flex align-items-center justify-content-center"
        >
          <FontAwesomeIcon icon={faCopy} />
        </Button>
      </Stack>



      <div className="d-flex flex-wrap">
        {[
          { name: "Google", key: "Google" },
          { name: "GPT", key: "GPT" },
          { name: "kling", key: "kling" },
          { name: "bytedance", key: "bytedance" },
        ].map((provider) => {
          const data = project.costTracker?.getProviderData(
            provider.key as Provider
          );

          return (
            <div key={provider.key} className="border rounded px-3 py-2">
              <div className="fw-semibold">{provider.name}</div>

              <div className="small text-muted d-flex gap-2">
                <span className="text-success">  {(data?.totalCost ?? 0).toFixed(2)}$</span>
                <span>{data?.taskCount ?? 0} tasks</span>
              </div>
            </div>
          );
        })}
      </div>

      <br />
      { /**
      <StringEditField
        label="HOPSHOT API KEY"
        value={userSettingsDB.data.api_keys.HOPSHOT_API_KEY || ""}
        onChange={async (newValue) => {
          await userSettingsDB.update(data => { data.api_keys.HOPSHOT_API_KEY = newValue; });
        }}
      />
       */}

    </div>
  );
});


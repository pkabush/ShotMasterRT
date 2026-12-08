// Scene.ts
import { Shot } from './Shot';
import { action, computed, makeObservable, observable, runInAction } from "mobx";
import { Project } from './fileSystem/Project';
//import { GoogleAI } from './GoogleAI';
import * as ResolveUtils from './ResolveUtils';
import { LocalFolder } from './fileSystem/LocalFolder';
import { Tags } from './Tags';
import { Storyboard } from './Storyboard';

import { action_shotGenerateImage } from '../components/Scene/Shot/Actions/Basic/Action_ShotGenerateImage';
import { LocalJson } from './fileSystem/LocalJson';
import { MediaFolder } from './fileSystem/MediaFolder';

const default_sceneInfoJson = {
  tags: [],
  shotsjson: "",
  script: "",
  split_shots_prompt: {
    preset: "split_shots",
  },
}

export class Scene extends MediaFolder {
  sceneJson: LocalJson | null = null;
  nodeGraphJson: LocalJson | null = null;
  is_generating_tags = false;
  is_generating_all_shot_images = false;
  selectedShot: Shot | null = null;
  references: Tags | null = null;
  storyboard: Storyboard | null = null;

  fields = {
    generated_tags_list: "generated_tags_list"
  }

  get project() {
    return Project.getProject();
  }

  constructor(parentFolder: LocalFolder | null, handle: FileSystemDirectoryHandle) {
    super(parentFolder, handle);

    // makeObservable instead of makeAutoObservable
    makeObservable(this, {
      sceneJson: observable,
      nodeGraphJson: observable,
      is_generating_tags: observable,
      is_generating_all_shot_images: observable,
      selectedShot: observable,
      references: observable,
      finishedShotsNum: computed,
      selectShot: action,
      shots: computed,
      shots_ordered: computed,
      project: computed,
    });
  }

  get shots() { return this.getType(Shot); }

  get shots_ordered() {
    const shots = this.getType(Shot);
    const shots_order_list: string[] = this.sceneJson?.getField("shots_order_list") ?? [];

    // Add missing shots to order list
    for (const shot of shots) {
      if (!shots_order_list.includes(shot.name)) {
        shots_order_list.push(shot.name);
      }
    }

    // Remove deleted shots from order list
    const shotNames = new Set(shots.map(shot => shot.name));
    for (let i = shots_order_list.length - 1; i >= 0; i--) {
      if (!shotNames.has(shots_order_list[i])) {
        shots_order_list.splice(i, 1);
      }
    }

    // Return ordered shots
    const shotsMap = new Map(shots.map(shot => [shot.name, shot]));

    return shots_order_list
      .map(name => shotsMap.get(name))
      .filter((shot): shot is Shot => shot !== undefined);
  }

  selectShot(shot: Shot | null) {
    if (shot == null) {
      this.selectedShot = null;
      return;
    }

    if (this.shots.includes(shot)) {
      this.selectedShot = shot;
    }
  }

  async load(): Promise<void> {
    try {
      this.sceneJson = await LocalJson.create(this, 'sceneinfo.json', default_sceneInfoJson);
      this.nodeGraphJson = await LocalJson.create(this, 'nodegraph.json');
      this.references = new Tags(this, this.sceneJson);
      await this.load_subfolders(Shot);
      await this.load_files();
      // Load StoryBoard Later to overwrite
      //this.storyboard = await LocalFolder.open(this, "Storyboard", Storyboard);
    } catch (err) {
      console.error('Error loading scene:', err);
      this.sceneJson = null;
    }
  }

  // create Shot
  async createShot(shotName?: string): Promise<Shot | null> {
    if (!shotName) shotName = this.nextShotName;

    if (!this.handle) {
      console.error("No scene folder available");
      return null;
    }

    // Check if the shot already exists
    const existingShot = this.shots.find(s => s.name === shotName);
    if (existingShot) {
      return existingShot;
    }

    try {
      const shot = LocalFolder.open(this, shotName, Shot);
      return shot;
    } catch (err) {
      console.error("Failed to create shot:", err);
      return null;
    }
  }

  get nextShotName(): string {
    const numbers = this.shots
      .map(shot => {
        const match = shot.name.match(/^SHOT_(\d+)$/);
        if (!match) return null;
        const rawNumber = parseInt(match[1], 10);
        // Strip last digit (floor to nearest 10)
        return Math.floor(rawNumber / 10) * 10;
      })
      .filter((n): n is number => n !== null);

    const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
    const nextNumber = maxNumber + 10;
    const padded = nextNumber.toString().padStart(3, '0');
    return `SHOT_${padded}`;
  }

  get finishedShotsNum(): number {
    return this.shots.filter(shot => shot.shotJson?.data?.finished).length;
  }

  getShotsWithStatus(status: string, exact = false): number {
    const keys = Shot.shot_states_keys;
    const targetIndex = keys.indexOf(status);

    if (targetIndex === -1) return 0;

    return this.shots.filter((shot) => {
      const shotState = shot.state;
      const shotIndex = keys.indexOf(shotState);

      if (exact) {
        return shotIndex === targetIndex;
      } else {
        return shotIndex >= targetIndex;
      }
    }).length;
  }

  get script() {
    return this.sceneJson?.data?.script;
  }

  // Scene.ts
  async generateAllShotImages() {
    runInAction(() => {
      this.is_generating_all_shot_images = true;
    });

    const tasks = this.shots
      .filter(shot => !shot.srcImage)
      .map(shot => action_shotGenerateImage(shot));

    await Promise.all(tasks);

    runInAction(() => {
      this.is_generating_all_shot_images = false;
    });
  }

  async createResolveXML() {

    const timeline = new ResolveUtils.FCPXMLBuilder(this.name);
    let offsetFrames = 1000;

    const timelineFolder = await LocalFolder.open(this.project.timelinesDirHandle, this.name);

    for (const shot of this.shots) {
      let id = "r1"
      const durationFrames = 5;
      const name = this.name + "_" + shot.name
      if (shot.srcImage) {
        const new_img = await shot.srcImage.copyToFolder(timelineFolder, "img_" + name);
        const img_path = this.project.projinfo?.getField("project_path") + new_img.path
        id = timeline.addAsset(img_path, "img_" + name)!;
      }

      if (shot.outVideo) {
        const new_vod = await shot.outVideo.copyToFolder(timelineFolder, "vod_" + name);
        const vod_path = this.project.projinfo?.getField("project_path") + new_vod.path;
        const vod_id = timeline.addAsset(vod_path, "vod_" + name, true, durationFrames)!;
        timeline.appendClip(vod_id, "vod_" + name, durationFrames, offsetFrames, 1);
      }

      if (shot.outVideoLipsync) {
        const new_vod = await shot.outVideoLipsync.copyToFolder(timelineFolder, "vodLS_" + name);
        const vod_path = this.project.projinfo?.getField("project_path") + new_vod.path;
        const vod_id = timeline.addAsset(vod_path, "vodLS_" + name, true, durationFrames)!;
        timeline.appendClip(vod_id, "vodLS_" + name, durationFrames, offsetFrames, 2);
      }

      // Add Black Frame or Image If Generated
      timeline.appendClip(id, name, durationFrames, offsetFrames);

      let extra = 1;
      for (const extra_vod of shot.pickedExtraVideo) {
        const new_vod = await extra_vod.copyToFolder(timelineFolder, "vod_" + name + "_extraVod_" + `${extra}`);
        const vod_path = this.project.projinfo?.getField("project_path") + new_vod.path;
        const vod_id = timeline.addAsset(vod_path, "vod_" + name, true, durationFrames)!;
        timeline.appendClip(vod_id, "vod_" + name, durationFrames, offsetFrames + extra * durationFrames, 1);
        extra += 1;
      }

      // Label
      timeline.appendText(name, durationFrames + (extra - 1) * durationFrames, offsetFrames, 3);
      offsetFrames += durationFrames + (extra - 1) * durationFrames;

    }

    timeline.log()
    timeline.save(this.project.timelinesDirHandle?.handle!);
  }

  addGeneratedTags() {
    this.sceneJson?.getField(this.fields.generated_tags_list).split("\n").map(
      (tag: string) => {
        if (this.getByAbsPath(tag)) {
          this.references?.addTag(tag);
        } else {
          console.log("MISSING TAG: ", tag)
        }
      })
  }

  async delete(show_dialogue = true) {
    await super.delete(show_dialogue);
    if (this.project.selectedScene == this && (!this.project.scenes?.includes(this)))
      this.project.setView({ type: "none" });
  }

  set_shot_list_index(shot: Shot, targetIndex: number) {
    const orderedShots = [...this.shots_ordered];

    const fromIndex = orderedShots.indexOf(shot);
    if (fromIndex === -1) return;

    // IMPORTANT: allow inserting at END
    targetIndex = Math.max(0, Math.min(targetIndex, orderedShots.length));

    if (fromIndex === targetIndex) return;

    orderedShots.splice(fromIndex, 1);

    // adjust only if we removed something before target
    let adjustedIndex = targetIndex;
    if (fromIndex < targetIndex) {
      adjustedIndex -= 1;
    }

    orderedShots.splice(adjustedIndex, 0, shot);

    this.sceneJson?.updateField(
      "shots_order_list",
      orderedShots.map(s => s.name)
    );
  }

  get_shot_list_index(shot: Shot): number {
    return this.shots_ordered.indexOf(shot);
  }

}



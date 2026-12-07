import { LocalFile } from "./LocalFile";
import type { LocalImage } from "./LocalImage";
import { LocalJson } from "../LocalJson";
import type { MediaFolder } from "../MediaFolder";
import { Shot } from "../Shot";
import * as webFileStorage from '../webFileStorage';
import { runInAction, makeObservable, observable, action, computed, override } from "mobx";
import type { LocalFolder } from "./LocalFolder";
import { Tags } from "../Tags";
import { Project } from "../Project";
import { postToWorker } from "../CloudflareWorker/WorkerUtils";

// LocalMediaInterface.ts
export class LocalMedia extends LocalFile {
  urlObject: string | null = null;
  web_url: string = "";
  mediaJson: LocalJson | null = null;
  file: File | null = null;
  references: Tags | null = null;

  _duration: number | null = null;
  _width: number | null = null;
  _height: number | null = null;

  assetType: string = "Image";

  bp_Uploaded: boolean = false;

  // internal promise
  private _urlPromise: Promise<string> | null = null;

  get mediaFolder(): MediaFolder {
    return this.parentFolder as MediaFolder;
  }

  get shot(): Shot | null {
    const shot = this.parentFolder?.parentFolder;
    return shot instanceof Shot ? shot : null;
  }

  constructor(parentFolder: LocalFolder, handle: FileSystemFileHandle) {
    super(parentFolder, handle)
    this.handle = handle;

    makeObservable(this, {
      urlObject: observable,
      web_url: observable,
      mediaJson: observable,
      bp_Uploaded: observable,

      _width: observable,
      _height: observable,

      revokeUrl: action,
      delete: override,
      getUrlObject: action,
      //Tags
      tags: computed,
      addTag: action,
      removeTag: action,
      setTags: action,
      load: action,

      _duration: observable,
      duration: computed,
      aspect: computed,
    });

    this._urlPromise = null; // initialize
  }

  async load(): Promise<void> {
    const mediaJson = await LocalJson.create(this.parentFolder!, this.name + '.json');
    runInAction(() => {
      this.mediaJson = mediaJson;
      this.references = new Tags(this, this.mediaJson);
    })
  }

  get name(): string {
    return this.handle.name;
  }

  // Delete from folder
  async delete(): Promise<void> {
    try {
      this.revokeUrl();
      if (this.mediaJson) { await this.mediaJson.updateField("", undefined); }
      await super.delete();
    } catch (err) {
      console.error('Failed to delete media file:', err);
      throw err;
    }
  }

  // Cleanup object URL
  revokeUrl(): void {
    if (this.urlObject) {
      URL.revokeObjectURL(this.urlObject);
      this.urlObject = null;
    }
  }

  async getWebUrl() {
    const nextUrl = await webFileStorage.ensureUploaded(await this.getFile());
    runInAction(() => { this.web_url = nextUrl; });
    return this.web_url;
  }

  async getGoogleFileURL() {
    const gfile = this.mediaJson?.getField("GoogleFile");

    if (gfile) {
      console.log("File Stored", gfile);
      return gfile.part;
    }

    console.log("Get Google File URL");
    const form = new FormData();
    form.append("file", await this.getFile());

    const uploaded = await postToWorker(form, "gemini/upload");
    console.log("Uploaded to google filesAPI:", uploaded);
    console.log("GFiles json", JSON.stringify(uploaded, null, 2));

    this.mediaJson?.updateField("GoogleFile", uploaded);

    return uploaded.part;
  }

  async isR2FileAvailable(): Promise<boolean> {
    const r2Url = this.mediaJson?.getField("R2_url");

    if (!r2Url) {
      return false;
    }

    try {
      const url = new URL(r2Url);

      const marker = "/files/downloadR2/";

      if (!url.pathname.startsWith(marker)) {
        return false;
      }

      const key = url.pathname.slice(marker.length);

      const checkUrl =
        `${url.origin}/files/checkR2/${key}`;

      const response = await fetch(checkUrl, {
        method: "HEAD",
      });

      return response.ok;

    } catch (err) {
      console.error("[R2] Availability check failed:", err);
      return false;
    }
  }

  get r2url() {
    return this.mediaJson?.getField("R2_url");
  }

  async uploadToR2(): Promise<string> {
    const r2_url = this.r2url;

    if (r2_url) {
      const exists = await this.isR2FileAvailable();

      if (exists) {
        console.log("R2 file still exists:", r2_url);
        return r2_url;
      }

      console.log("R2 file expired/deleted, uploading again...");
    }

    try {
      // Get the actual local file
      const file = await this.getFile();

      // Ask Worker for a presigned R2 upload URL
      const response = await postToWorker(
        {
          filename: file.name,
          contentType: file.type || undefined,
          size: file.size,
        },
        "files/uploadR2"
      );

      const {
        uploadUrl,
        url,
        key,
      } = response;

      if (!uploadUrl || !url) {
        throw new Error("Worker did not return R2 upload URL");
      }

      // Upload directly to R2
      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: file.type
          ? {
            "Content-Type": file.type,
          }
          : undefined,
        body: file,
      });

      if (!uploadResponse.ok) {
        throw new Error(
          `R2 upload failed: ${uploadResponse.status} ${await uploadResponse.text()}`
        );
      }

      // Store the authenticated Worker URL
      runInAction(() => {
        this.web_url = url;
      });

      console.log("[R2] Uploaded:", {
        key,
        url,
        filename: file.name,
        size: file.size,
      });

      this.mediaJson?.updateField("R2_url", url);
      return url;

    } catch (err) {
      console.error("[R2] Upload failed:", err);
      throw err;
    }
  }

  async getByteplusAssetStatus(): Promise<boolean> {
    const asset_id = this.mediaJson?.getField("byteplus_id");
    if (!asset_id) {
      console.log("Missing Asset ID")
      return false;
    }

    console.log("Byteplus Asset ID", asset_id);

    const response = await postToWorker(
      { Id: asset_id, },
      "seedance/asset",
      { action: "GetAsset" }
    );

    console.log("Byteplus Asset Check RES", response);

    const uploaded = response.Result.Status === "Active"
    runInAction(() => {this.bp_Uploaded = uploaded;})    

    return uploaded;


  }

  get bytePlusUrl() {
    return this.mediaJson?.getField("byteplus_id");
  }

  async uploadToByteplus(): Promise<string> {
    const url = await this.uploadToR2()

    const response = await postToWorker(
      {
        GroupId: "group-20261008200229-n6nmh",
        URL: url,
        AssetType: this.assetType,
        Moderation: { Strategy: "Skip" },
      },
      "seedance/asset",
      { action: "CreateAsset" }
    );

    console.log("Upload Asset RES", response);

    if (response.Result.Id) {
      this.mediaJson?.updateField("byteplus_id", response.Result.Id);
      console.log("Byteplus Asset ID", response.Result.Id);
    }

    return response.Result.Id;
  }

  async getUrlObject(): Promise<string> {
    if (this.urlObject) return this.urlObject; // already loaded
    if (this._urlPromise) return this._urlPromise; // already loading

    // store promise so concurrent calls reuse it
    this._urlPromise = (async () => {
      try {
        const file = await this.getFile();

        // Revoke old URL if any
        //if (this.urlObject) URL.revokeObjectURL(this.urlObject);

        const objectUrl = URL.createObjectURL(file);
        runInAction(() => { this.urlObject = objectUrl; });
      } catch (err) {
        console.error("Failed to create object URL:", err);
        runInAction(() => { this.urlObject = ""; });
      } finally {
        // clear the promise so next call can retry if needed
        this._urlPromise = null;
      }
      return this.urlObject!;
    })();
    return this._urlPromise;
  }

  get tags(): string[] {
    if (!this.mediaJson) return [];
    const tags = this.mediaJson.getField("tags");
    return Array.isArray(tags) ? tags : [];
  }

  async setTags(tags: string[]) {
    if (!this.mediaJson) return;
    const cleaned = Array.from(new Set(tags.filter(Boolean)));
    await this.mediaJson.updateField("tags", cleaned.length ? cleaned : undefined);
  }

  async addTag(tag: string) {
    if (!tag) return;
    const current = this.tags;
    if (current.includes(tag)) return;
    await this.setTags([...current, tag]);
    this.onTagChanged(tag, true);
  }

  async removeTag(tag: string) {
    const current = this.tags;
    if (!current.includes(tag)) return;
    await this.setTags(current.filter(t => t !== tag));
    this.onTagChanged(tag, false);
  }

  hasTag(tag: string): boolean {
    return this.tags.includes(tag);
  }

  toggleTag(tag: string) {
    if (!tag) return;
    if (this.hasTag(tag)) { this.removeTag(tag); }
    else { this.addTag(tag); }
  }

  async openInNewTab() {
    try {
      const url = await this.getUrlObject();
      const tabName = this.path.replace(/[\/\\]/g, "_");
      window.open(url, tabName, "noopener,noreferrer");
    } catch (err) {
      console.error("Failed to open media in new tab:", err);
    }
  }

  onTagChanged(tag: string, added: boolean) {
    if (added && !this.mediaFolder.multi_tags.includes(tag)) {
      for (const otherMedia of this.mediaFolder.media) {
        if (otherMedia !== this && otherMedia.hasTag(tag)) {
          otherMedia.removeTag(tag);
        }
      }
    }
  }

  // Gen Info
  get genInfo(): any | null {
    if (!this.mediaJson) return null;
    return this.mediaJson.getField("geninfo");
  }

  get sourceImage(): LocalImage | null {
    if (!this.mediaJson) return null;
    const source_path = this.genInfo?.source;
    if (!source_path) return null;
    return this.getByAbsPath(source_path) as LocalImage;
  }

  get generatedMedia(): LocalMedia[] {
    const generated_images: LocalMedia[] = [];

    for (const media of this.mediaFolder!.media) {
      if (media.genInfo && media.genInfo.source) {
        if (media.genInfo.source == this.path) generated_images.push(media);
      }
    }

    return generated_images;
  }

  async copyToClipboard(): Promise<void> {
    try {
      console.log("Copy to clipboard", this.path);
      const fullPath =
        (Project.getProject().projinfo?.getField("project_path") ?? "")
          .replace(/\\/g, "/") + this.path;

      await navigator.clipboard.writeText(
        JSON.stringify({
          local_path: this.path,
          full_path: fullPath,
        })
      );

      const items = await navigator.clipboard.read();
      console.log("Clipboard items:", items);
    } catch (err) {
      console.error("Copy To Clipboard Error", err);
    }
  }
  get duration() {
    return this._duration ?? 3;
  }
  get start_timecode() {
    return this.mediaJson?.getField("start_timecode") ?? 0.0;
  }
  get end_timecode() {
    return this.mediaJson?.getField("end_timecode") ?? this.duration;
  }
  set start_timecode(timecode) {
    this.mediaJson?.updateField("start_timecode", timecode);
  }
  set end_timecode(timecode) {
    this.mediaJson?.updateField("end_timecode", timecode);
  }
  get aspect() {
    return (this._width ?? 100) / (this._height ?? 100);
  }

  async toBlob(): Promise<Blob> {
    const file = await this.getFile();
    return new Blob([await file.arrayBuffer()], { type: file.type });
  }

  async download() {
    const blob = await this.toBlob()
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = this.name;
    a.click();
    URL.revokeObjectURL(url);
    console.log(`Downloaded ${this.name}`);
  }




}

import { makeObservable, observable, runInAction } from "mobx";
import { LocalFile } from "./LocalFile";
import type { LocalFolder } from "./LocalFolder";


export class LocalText extends LocalFile {
  text: string = "";

  constructor(
    parentFolder: LocalFolder,
    handle: FileSystemFileHandle,
  ) {
    super(parentFolder, handle);

    makeObservable(this, {
      text: observable,
    });
  }

  async load() {
    const file = await this.handle.getFile();
    const text = await file.text();
    runInAction(() => {
      this.text = text;
    });
  }

  static async create(
    folder: LocalFolder,
    filename: string,
    defaultText: string = ""
  ): Promise<LocalText> {
    const handle = await folder.handle.getFileHandle(filename, { create: true });

    const localText = new LocalText(folder, handle);
    await localText.load();

    runInAction(() => {
      localText.text = defaultText;
    })

    return localText;
  }


  private saveTimeout: any = null;

  scheduleSave(delay = 200) {
    if (this.saveTimeout) {      
      clearTimeout(this.saveTimeout);
    }

    this.saveTimeout = setTimeout(() => {      
      this.save();
    }, delay);
  }

  /**
   * Save JSON to disk. Creates the file if it doesn't exist yet.
   * Deletes the file if data is empty.
   */
  async save(): Promise<void> {
    try {

      let permission = await this.handle.queryPermission({ mode: "readwrite" });
      if (permission !== "granted") {
        permission = await this.handle.requestPermission({ mode: "readwrite" });
      }
      if (permission !== "granted") throw new Error("No permission to write file");

      const writable = await this.handle.createWritable();
      await writable.write(this.text);
      await writable.close();
    } catch (err) {
      console.error("Error saving JSON:", err);
    }
  }

  log() {
    console.log(this.text);
  }
}

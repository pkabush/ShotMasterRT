import type { Task, TasksJson } from "../../Task";
import { Project } from "../../fileSystem/Project";
import { getFromWorker, postToWorker } from "../../CloudflareWorker/WorkerUtils";
import { ai_providers } from "../AI_provider";

type Parameters = { resolution: string; ratio: string; duration: number };
type Frame = { type: "first_frame" | "last_frame"; url: string };
type Update = {
    status: "pending" | "failed" | "succeeded";
    url?: string;
    video_url?: string;
    status_message?: string;
    cost?: number | null;
};

const checking = new Set<string>();

export class HappyWan {
    static owns(task: Task) {
        return task.data?.provider === ai_providers.ALIBABA;
    }

    static async generateVideo(queue: TasksJson, prompt: string, parameters: Parameters, media: Frame[] = []) {
        if (!prompt.trim()) throw new Error("Enter a prompt.");
        const name = Project.getProject().project_name;
        const project_name = name?.trim() ? name : undefined;
        const model = "happywan";
        const payload = {
            model,
            input: { prompt: prompt.trim(), ...(media.length ? { media } : {}) },
            parameters: { ...parameters, output_format: "mp4" },
        };
        const result = await postToWorker(payload, "alibaba/generate", {}, "json", AbortSignal.timeout(90000));
        if (!result) return;
        if (!result.task_id) throw new Error("Missing HappyWan task ID. Check tasks before resubmitting.");
        return queue.addTask(result.task_id, {
            provider: ai_providers.ALIBABA, task_id: result.task_id, project_name,
            status: "pending", cost: null, geninfo: { model, ...parameters, prompt },
        });
    }

    static async apply(task: Task, update: Update) {
        // Task instances are recreated from JSON. Commit status before awaiting the download.
        if (!this.owns(task) || task.status !== "pending") return;
        const url = update.video_url || update.url;
        if (update.status === "succeeded" && !url) {
            task.update({ status_message: "Missing HappyWan video URL. Check status again." });
            return;
        }
        if (update.status === "pending" && !task.data.status_message && !update.status_message) return;
        task.update({
            status: update.status, cost: update.cost ?? null,
            status_message: update.status_message || (update.status === "failed" ? "HappyWan generation failed" : ""),
            url,
        });
        if (update.status === "succeeded") {
            try { await task.downloadResults(); }
            catch (error) { if (task.data) task.update({ status_message: String(error) }); }
        }
    }

    static async check(task: Task) {
        if (!this.owns(task) || task.status !== "pending" || checking.has(task.id)) return;
        checking.add(task.id);
        try {
            const project_name = task.data.project_name;
            const update = await getFromWorker("alibaba/status/" + encodeURIComponent(task.id),
                project_name ? { project_name } : {}, AbortSignal.timeout(30000));
            if (update.task_id !== task.id || !["pending", "failed", "succeeded"].includes(update.status)) throw new Error("Invalid HappyWan status response.");
            await this.apply(task, update);
        } catch (error) {
            if (!this.owns(task) || task.status !== "pending") return;
            task.update({ status_message: String(error) });
        } finally {
            checking.delete(task.id);
        }
    }
}

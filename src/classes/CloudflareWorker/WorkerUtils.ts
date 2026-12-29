import { useDebugStore } from "../../contexts/DebugStore";
import { useUserStore, WORKER_URL } from "../../contexts/GoogleUserContext";
import { Project } from "../fileSystem/Project";



export class WorkerError extends Error {
    readonly status: number;
    readonly code?: string;
    constructor(status: number, message: string, code?: string) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

async function workerError(res: Response) {
    const raw = await res.text();
    let message = raw;
    let code: string | undefined;
    try {
        const data = JSON.parse(raw);
        const error = data?.error;
        const detail = data?.message ?? error?.message;
        const providerCode = data?.code ?? error?.code;
        if (typeof providerCode === "string" || typeof providerCode === "number") {
            code = String(providerCode);
        }
        message = [typeof error === "string" ? error : "", detail]
            .filter((value, i, values) => typeof value === "string" && value && values.indexOf(value) === i)
            .join(" — ");
    } catch { /* plain text */ }
    const reason = message || `HTTP ${res.status} ${res.statusText}`;
    const description = code ? `${reason} [${code}]` : reason;
    return new WorkerError(res.status, res.status === 401 ? description + ". Please sign in again." : description, code);
}

export async function postToWorker(
    payload: any,
    subpath: string,
    additional_url_params: Record<string, string> = {},
    responseType: "json" | "blob" | "stream" = "json",
    signal?: AbortSignal,
) {
    try {
        const debug_log = useDebugStore.getState().debug_log ? "true" : "false";
        const username = useUserStore.getState().user?.name ?? "";
        const admin = useUserStore.getState().user?.admin ?? false;
        const project = Project.getProject();

        if (!project.project_name?.trim() && !admin ) {
            window.alert("ERROR: Project NOT set. Please Set Project!");
            return;
        }

        const params = new URLSearchParams({
            ...(project.project_name?.trim() ? { project_name: project.project_name } : {}),
            ...(project.name ? { folder: project.name } : {}),
            username,
            debug_log,
            ...additional_url_params,
        });

        const headers: Record<string, string> = {};

        let body: BodyInit;

        if (payload instanceof FormData) {
            body = payload;
        } else {
            headers["Content-Type"] = "application/json";
            body = JSON.stringify(payload);
        }

        const res = await fetch(`${WORKER_URL}/${subpath}?${params}`, {
            method: "POST",
            headers,
            body,
            credentials: "include",
            signal,
        });

        if (!res.ok) {
            throw await workerError(res);
        }

        // TRY TO READ COST FROM HEADERS
        const headerCost = res.headers.get("x-cost");
        const headerProvider = res.headers.get("x-provider");
        const headerTaskId = res.headers.get("x-task-id");

        console.log("Headers", headerCost, headerProvider, headerTaskId);

        // Return raw response for streaming.
        if (responseType === "stream") {
            return res;
        }

        // Return binary response when requested.
        if (responseType === "blob") {
            return await res.blob();
        }

        const response = await res.json();

        // STORE COSTS
        if (response.cost && response.id && response.provider) {
            project.costTracker?.addCost(
                response.id,
                response.provider,
                response.cost
            );
        }

        return response;

    } catch (err) {
        console.error(`Worker error (${subpath})`, err);
        throw err;
    }
}


export async function getFromWorker(
    subpath: string,
    additional_url_params: Record<string, string> = {},
    signal?: AbortSignal,
) {
    try {
        const params = new URLSearchParams(additional_url_params);
        const query = params.toString();

        const url = query
            ? `${WORKER_URL}/${subpath}?${query}`
            : `${WORKER_URL}/${subpath}`;

        const res = await fetch(url, {
            method: "GET",
            signal,
            credentials: "include",
        });

        if (!res.ok) { throw await workerError(res); }
        const contentType = res.headers.get("content-type") ?? "";

        if (contentType.includes("application/json")) {
            return await res.json();
        }

        return await res.text();

    } catch (err) {
        console.error(`Worker error (${subpath})`, err);
        throw err;
    }
}



export async function loginToWorker(
    googleIdToken: string
) {
    try {
        const res = await fetch(`${WORKER_URL}/auth/login`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${googleIdToken}`,
            },
            credentials: "include",
        });

        if (!res.ok) {
            throw new Error(await res.text());
        }

        return await res.json();

    } catch (err) {
        console.error("Worker login error", err);
        throw err;
    }
}

export async function getWorkerUser() {
    const response = await fetch(`${WORKER_URL}/auth/user`, {
        method: "GET",
        credentials: "include",
    });
    if (!response.ok) { return null; }
    const data = await response.json();
    return data.user;
}



export async function patchToWorker(
    payload: any,
    subpath: string,
    additional_url_params: Record<string, string> = {}
) {
    try {
        const params = new URLSearchParams(additional_url_params);
        const query = params.toString();

        const url = query
            ? `${WORKER_URL}/${subpath}?${query}`
            : `${WORKER_URL}/${subpath}`;

        const res = await fetch(url, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload),
            credentials: "include"
        });

        if (!res.ok) {
            throw new Error(await res.text());
        }

        return await res.json();

    } catch (err) {
        console.error(`Worker PATCH error (${subpath})`, err);
        throw err;
    }
}


export async function deleteFromWorker(
    subpath: string,
    additional_url_params: Record<string, string> = {}
) {
    try {
        const params = new URLSearchParams(additional_url_params);
        const query = params.toString();

        const url = query
            ? `${WORKER_URL}/${subpath}?${query}`
            : `${WORKER_URL}/${subpath}`;

        const res = await fetch(url, {
            method: "DELETE",
            credentials: "include",
        });

        if (!res.ok) {
            throw new Error(await res.text());
        }

        const contentType = res.headers.get("content-type") ?? "";

        if (contentType.includes("application/json")) {
            return await res.json();
        }

        return await res.text();

    } catch (err) {
        console.error(`Worker DELETE error (${subpath})`, err);
        throw err;
    }
}

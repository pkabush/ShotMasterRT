import { type AIGenerateParms, type AIProvider, type AIResult, type ImageResult } from "../AI_provider";
import { postToWorker } from "../../CloudflareWorker/WorkerUtils";
import { LocalImage } from "../../fileSystem/LocalImage";

//import { getSeedanceSendImages } from "../../components/BytePlus/SeedanceHelper";
import { useUserStore } from "../../../contexts/GoogleUserContext";
import AI_Utils, { type AIMessage } from "../AI_message_utils";
import type { LocalVideo } from "../../fileSystem/LocalVideo";
import {  uploadTextToR2 } from "../../fileSystem/LocalFile";



export type SeedanceContent =
    | {
        type: "text";
        text: string;
    }
    | {
        type: "image_url";
        image_url: {
            url: string;
        };
        role?: "reference_image" | "first_frame" | "last_frame";
    };


const test_web = false
export const SEEDANCE_CALLBACK_URL =
    import.meta.env.DEV && !test_web
        ? `https://subalate-evia-squelchingly.ngrok-free.dev/`
        : `https://shotmasterworker.kabushpavel.workers.dev/`;


/*
export type TTSRequest = {
    text?: string;
    ssml?: string;
    model_id?: string;
    language_code?: string;

    output_format?: {
        format?: "mp3" | "pcm" | "ogg_opus";
        sample_rate?: number;
        bit_rate?: number;
    };

    voice_settings?: {
        speed?: number;
        volume?: number;
        pitch?: number;
        instructions?: string[];
        similarity_boost?: boolean;
    };

    enable_subtitle?: boolean;
    pronunciation_dictionary?: {
        tone?: string[];
    };

    session_id?: string;
    text_normalization?: boolean;
    enable_markdown_filter?: boolean;
    silence_duration?: number;
};

export type TTSEvent =
    | {
        event: "ready";
        session_id: string;
    }
    | {
        event: "audio";
        audio: string;
    }
    | {
        event: "alignment";
        text: string;
        words: {
            word: string;
            startTime: number;
            endTime: number;
            phonemes: any[];
        }[];
    }
    | {
        event: "final";
        is_final: boolean;
        reason: string;
    }
    | {
        event: "error";
        error: {
            type: string;
            code: string;
            message: string;
            param?: string | null;
            request_id?: string;
        };
    };


export type TTSRequestOptions = {
    voice_id: string;
    text?: string;
    ssml?: string;
    model_id?: string;
    language_code?: string;
    output_format?: TTSRequest["output_format"];
    voice_settings?: TTSRequest["voice_settings"];
    enable_subtitle?: boolean;
    pronunciation_dictionary?: TTSRequest["pronunciation_dictionary"];
    session_id?: string;
    text_normalization?: boolean;
    enable_markdown_filter?: boolean;
    silence_duration?: number;
    signal?: AbortSignal;
};
*/



export class SeedanceAI implements AIProvider {
    public static options = {
        video: {
            generate_audio: {
                on: true,
                off: false,
            },
            resolution: {
                default: "",
                "480p": "480p",
                "720p": "720p",
                "1080p": "1080p",
                "4k": "4k",
            },
            ration: {
                "adaptive": "adaptive",
                "16:9": "16:9",
                "4:3": "4:3",
                "1:1": "1:1",
                "3:4": "3:4",
                "9:16": "9:16",
                "21:9": "21:9",
            },
            duration: {
                "default": "",
                "4": "4",
                "5": "5",
                "6": "6",
                "7": "7",
                "8": "8",
                "9": "9",
                "10": "10",
                "11": "11",
                "12": "12",
                "13": "13",
                "14": "14",
                "15": "15",
                "16": "16",
                "17": "17",
                "18": "18",
                "19": "19",
                "20": "20",
                "21": "21",
                "22": "22",
                "23": "23",
                "24": "24",
                "25": "25",
                "26": "26",
                "27": "27",
                "28": "28",
                "29": "29",
                "30": "30",
            },
            models: {
                "seed_2.0": "dreamina-seedance-2-0-260128",
                "seed_2.5": "dreamina-seedance-2-5-260628",
                "seed_2.6": "dreamina-seedance-2-6-261215",
                "seed_2.6-flash": "dreamina-seedance-2-6-flash-261215",                
            }

        },
        image_models: [
            "dola-seedream-5-0-pro-260628",
            //"dola-seedream-5-0-flash-260915",
            //"seedream-5-0-lite-260128",
            "bytedance/seedream-5-pro",
            //'bytedance/seedream-5-lite',
        ],
    }

    public static textMsg(text: string): SeedanceContent {
        if (!text) throw new Error("textMsg requires text");
        return {
            type: "text",
            text,
        };
    }

    public static async imgMsg(
        url: string | LocalImage,
        role: "reference_image" | "first_frame" | "last_frame" | undefined = "reference_image"
    ): Promise<SeedanceContent> {
        if (!url) throw new Error("imgMsg requires a url");

        let parsed_url;
        if (url instanceof LocalImage) {
            if (await url.getByteplusAssetStatus()) {
                parsed_url = "asset://" + url.mediaJson?.getField("byteplus_id");
            }
            else {
                parsed_url = await url.uploadToR2();
            }
        }
        else {
            parsed_url = url;
        }

        return {
            type: "image_url",
            image_url: { url: parsed_url },
            ...(role ? { role } : {}),
        };
    }

    public static async videoMsg(
        video: LocalVideo,
        role: "reference_video" = "reference_video"
    ): Promise<SeedanceContent> {
        let url;

        if (await video.getByteplusAssetStatus()) {
            url = "asset://" + video.mediaJson?.getField("byteplus_id");
        }
        else {
            //url = await video.uploadToR2();
            url = await video.getWebUrl();
        }

        return {
            type: "video_url",
            video_url: { url },
            role,
        } as any;
    }

    public static audioMsg(
        url: string,
        role: "reference_audio" = "reference_audio"
    ): SeedanceContent {
        if (!url) throw new Error("audioMsg requires a url");
        return {
            type: "audio_url",
            audio_url: { url },
            role,
        } as any;
    }

    private static async postToSeedance(payload: any) {
        console.log("[SEEDANCE] Seedance request:", payload);
        const hasVideo = payload.content.some((item: any) => item.type === "video_url");
        // CALLBACK ONLY WORKS FOR SERVER                
        const callback = new URL(SEEDANCE_CALLBACK_URL + "seedance/callback");

        callback.searchParams.set("hasVideo", hasVideo);
        callback.searchParams.set("user", useUserStore.getState().user?.sub ?? "");
        callback.searchParams.set("email", useUserStore.getState().user?.email ?? "");

        //set is_draft
        const isDraft = payload.content?.some((item: any) => item.type === "draft_task");
        if (isDraft) {
            callback.searchParams.set("draft", "true");
            if (payload.generate_audio !== undefined) {
                callback.searchParams.set("generate_audio", String(payload.generate_audio));
            }
            delete payload.generate_audio;
        }

        payload.callback_url = callback.toString();
        console.log("[SEEDANCE] Seedance request with callback:", payload);

        const data = await postToWorker(payload, "seedance/generate", { model: payload.model, });
        console.log("[SEEDANCE] Seedance response:", data);
        return data;
    }

    // ================= GENERATE VIDEO =================
    public static async generateVideo(options: {
        content: SeedanceContent[];
        model?: string;
        ratio?: string;
        duration?: number;
        generate_audio?: boolean;
        watermark?: boolean;
        resolution?: string;
        draft?: boolean;
        seed?: number;
    }) {
        const {
            content,
            model = "dreamina-seedance-2-0-260128",
            ratio = "adaptive",
            duration,
            generate_audio = true,
            watermark = false,
            resolution,
            draft = false,
            seed = -1,
        } = options;

        if (!content || content.length === 0) {
            throw new Error("Content array is required");
        }

        const payload: any = {
            model,
            content,
            generate_audio,
            ratio,
            watermark,
            seed,
        };

        if (duration !== undefined) { payload.duration = duration; }
        if (resolution) { payload.resolution = resolution; }
        if (draft) {
            payload.draft = true;
            payload.resolution = "480p";
        }

        const data = await this.postToSeedance(payload);
        console.log("[SEEDANCE] seed res", data);

        return {
            id: data?.id || data?.task_id || null,
            raw: data,
        };
    }

    public static async renderDraft(options: {
        model: string;
        draft_id: number;
        generate_audio: boolean;
    }) {
        const { model, draft_id, generate_audio } = options;

        const payload: any = {
            model,
            resolution: "1080p",
            content: [{
                type: "draft_task",
                draft_task: {
                    "id": draft_id,
                }
            }],
            generate_audio,
        };

        const data = await this.postToSeedance(payload);
        console.log("[SEEDANCE] seed res", data);

        return {
            id: data?.id || data?.task_id || null,
            raw: data,
        };
    }

    async generateText(params: AIGenerateParms): Promise<string | null> {
        console.log("[SEEDANCE] Byteplus Generate Text Not Implemented", params);
        return null
    }

    async generateImage(params: AIGenerateParms): Promise<ImageResult | null> {
        //console.log("Byteplus Generate Image Not Implemented", params);
        const messages: AIMessage[] = [];
        if (params.prompt) { messages.push(params.prompt); }
        if (params.images?.length) { messages.push(...params.images); }
        const res = await this.sendMessages(messages, params.model ?? SeedanceAI.options.image_models[0], params.aspect_ratio, params.resolution);
        if (!res) return null;
        return res as ImageResult;
    }

    async sendMessages(
        messages: AIMessage[],
        model: string,
        aspect_ratio?: string,
        resolution?: string,
    ): Promise<AIResult | null> {
        try {
            console.log("[SEEDANCE] Bytedance Send Messages", { messages, model, aspect_ratio, resolution });

            const image_models = new Set(SeedanceAI.options.image_models);
            // Gather Image response
            if (image_models.has(model)) {
                const prompt = AI_Utils.messagesToJoinedPrompt(messages);
                const images = AI_Utils.messagesToLocalImages(messages)
                console.log("[SEEDANCE] Generating Image", { model, prompt, images });


                const size = getResolution(resolution, aspect_ratio);

                // Create Payload
                const payload: any = {
                    model,
                    prompt,
                    image: await Promise.all(
                        images.map(async (img) => {
                            // Uploaded To R2
                            const parsed_url = await img.uploadToR2();
                            return parsed_url;

                            // Base 64 Json
                            //const ai_image = await img.getAIImage();
                            //return `data:${ai_image.mime};base64,${ai_image.rawBase64}`;

                            // User Asset If Present
                            // CANT USE Assets here ??
                            /*
                            if (await img.getByteplusAssetStatus()) {
                                console.log("[Byteplus] Image is uploaded as asset ");
                                return "asset://" + img.mediaJson?.getField("byteplus_id");
                            }
                            else {
                                // Upload To Storage ALWAYS
                                console.log("[Byteplus] Uploading Image to R2 ");
                                return await img.uploadToR2();
                            }
                                */
                        })
                    ),
                    size,
                    watermark: false,
                    //response_format: "b64_json",
                    output_format: "png",
                };

                console.log("[Bytedance] Payload:", payload)
                const response = await postToWorker(
                    payload,
                    model == 'bytedance/seedream-5-pro'
                        ? "seedance/generate-image"
                        : "seedance/generate-image-old"
                    ,
                    { model, size }
                );
                console.log("[Bytedance] Response:", response);


                //const imageUrl = response.data[0].url;
                const imageUrl = response.result.images[0];
                const base64Obj = await imageUrlToBase64(imageUrl);

                //return { base64Obj, id: AI_Utils.generateImageName(model, "generate"), };
                return {
                    base64Obj,
                    id: AI_Utils.generateImageName("seedream_5_0_pro", "generate"),
                    geninfo: {
                        response: response,
                    }
                };

                return {
                    base64Obj: {
                        rawBase64: response.data[0].b64_json,
                        mime: `image/${response.data[0].output_format}`,
                    },
                    id: AI_Utils.generateImageName(model, "generate"),
                };



            }
        } catch (error) {
            console.error("[BytePlus] Image generation failed", {
                model,
                error:
                    error instanceof Error
                        ? error.message
                        : "Unknown image generation error",
            });

            return null;
        }

        return null;
    }


    // ================= GENERATE AUDIO =================
    public static async generateAudio(options: {
        text: string;
        model?: string;
        video?: string;
        audios?: string[];
        output_format?: "wav" | "mp3" | "pcm" | "ogg_opus";
        audio_config?: {
            sample_rate?: 8000 | 16000 | 24000 | 32000 | 44100 | 48000;
            speech_rate?: number;
            loudness_rate?: number;
            pitch_rate?: number;
        };
    }) {
        const {
            text,
            model = "dola-seed-audio-1-5-261128",
            video,
            audios = [],
            output_format = "wav",
            audio_config,
        } = options;

        // Validation
        if (!text?.trim()) {
            throw new Error("Text is required for audio generation");
        }

        if (audios.length > 6) {
            throw new Error("Maximum 6 reference audios allowed");
        }

        if (audios.some(url => !url?.trim())) {
            throw new Error("Invalid reference audio URL");
        }

        if (video !== undefined && !video.trim()) {
            throw new Error("Invalid reference video URL");
        }

        const config = {
            sample_rate: audio_config?.sample_rate,
            speech_rate: audio_config?.speech_rate,
            loudness_rate: audio_config?.loudness_rate,
            pitch_rate: audio_config?.pitch_rate,
        };

        // Validate audio configuration
        if (
            config.speech_rate !== undefined &&
            (config.speech_rate < -50 || config.speech_rate > 100)
        ) {
            throw new Error("speech_rate must be between -50 and 100");
        }

        if (
            config.loudness_rate !== undefined &&
            (config.loudness_rate < -50 || config.loudness_rate > 100)
        ) {
            throw new Error("loudness_rate must be between -50 and 100");
        }

        if (
            config.pitch_rate !== undefined &&
            (config.pitch_rate < -12 || config.pitch_rate > 12)
        ) {
            throw new Error("pitch_rate must be between -12 and 12");
        }

        if (
            output_format === "ogg_opus" &&
            config.sample_rate !== undefined &&
            config.sample_rate !== 48000
        ) {
            throw new Error("ogg_opus only supports 48000 Hz");
        }

        // Build content
        const content: any[] = [
            {
                type: "text",
                text: text.trim(),
            },
        ];

        // Add reference audios
        for (const url of audios) {
            content.push({
                type: "audio_url",
                audio_url: {
                    url: url.trim(),
                },
                role: "reference_audio",
            });
        }

        // Add reference video
        if (video) {
            content.push({
                type: "video_url",
                video_url: {
                    url: video.trim(),
                },
                role: "reference_video",
            });
        }

        // Build payload
        const payload: any = {
            model,
            content,
            output_format,
        };

        // Include only provided audio configuration
        const filteredConfig = Object.fromEntries(
            Object.entries(config).filter(
                ([, value]) => value !== undefined
            )
        );

        if (Object.keys(filteredConfig).length > 0) {
            payload.audio_config = filteredConfig;
        }

        console.log("[SEEDANCE] Generating Audio:", payload);

        const task_type = video ? "videoDubbing" : "text2audio";

        const data = await postToWorker(
            payload,
            "seedance/generate_audio",
            { model, task_type }
        );

        console.log("[SEEDANCE] Audio response:", data);


        return {
            id: data?.id || data?.task_id || null,
            raw: data,
        };
    }
    // ================= VIDEO DUBBING / TRANSLATION =================
    public static async dubVideo(options: {
        video: string;
        target_language:
        | "zh" | "en" | "ja" | "ko" | "de" | "fr"
        | "pt-BR" | "th" | "id" | "vi" | "ms" | "fil"
        | "it" | "ru" | "nl" | "pl" | "tr" | "sv"
        | "es-ES" | "es-MX" | "ar" | "pt-PT" | "fi"
        | "da" | "no" | "cs" | "hu" | "el" | "ro" | "hi";
        model?: string;
        glossaries?: {
            source: string;
            target: string;
        }[];
        subtitleText?: string;
    }) {
        const {
            video,
            target_language,
            model = "dola-seed-audio-1-5-261128",
            glossaries = [],
        } = options;

        // Validation
        if (!video?.trim()) {
            throw new Error("Source video URL is required");
        }

        if (!target_language?.trim()) {
            throw new Error("Target language is required");
        }

        const supportedLanguages = [
            "zh", "en", "ja", "ko", "de", "fr",
            "pt-BR", "th", "id", "vi", "ms", "fil",
            "it", "ru", "nl", "pl", "tr", "sv",
            "es-ES", "es-MX", "ar", "pt-PT", "fi",
            "da", "no", "cs", "hu", "el", "ro", "hi",
        ];

        if (!supportedLanguages.includes(target_language)) {
            throw new Error(
                `Unsupported target language: ${target_language}`
            );
        }

        if (!Array.isArray(glossaries)) {
            throw new Error("Glossaries must be an array");
        }

        if (
            glossaries.some(
                item =>
                    !item?.source?.trim() ||
                    !item?.target?.trim()
            )
        ) {
            throw new Error("Invalid glossary entry");
        }




        // Build content
        const content = [
            {
                type: "video_url",
                video_url: {
                    url: video.trim(),
                },
                role: "dubbing_video",
            },
        ];

        // Build dubbing configuration
        const dubbing_config: any = {
            target_language,
        };

        // Custom target-language SRT
        if (options.subtitleText) {
            const srt = options.subtitleText;

            const subtitleUrl = await uploadTextToR2(
                srt,
                "subtitle.srt",
                "text/plain; charset=utf-8"
            );

            dubbing_config.custom_subtitle = {
                format: "srt",
                url: subtitleUrl
            };
        }


        // Include optional glossaries
        if (!options.subtitleText && glossaries.length > 0) {
            dubbing_config.glossaries = glossaries.map(item => ({
                source: item.source.trim(),
                target: item.target.trim(),
            }));
        }

        // Build payload
        const payload = {
            model,
            content,
            dubbing_config,
        };

        console.log("[SEEDANCE] Dubbing Video:", payload);

        const data = await postToWorker(
            payload,
            "seedance/generate_audio",
            {
                model,
                task_type: "videoDubbing",
            }
        );

        console.log("[SEEDANCE] Video dubbing response:", data);

        return {
            id: data?.id || data?.task_id || null,
            raw: data,
        };
    }
    // ================= STEM SEPARATION =================
    public static async stemSeparateAudio(options: {
        audio: string;
        model?: string;
        prompt?: string;
    }) {
        const {
            audio,
            model = "dola-seed-audio-1-5-261128",
            prompt = "Split this audio into separate tracks for vocals, sound effects, and background music, and provide the name and content description for each track.",
        } = options;

        // Validation
        if (!audio?.trim()) {
            throw new Error("Source audio URL is required");
        }

        if (!prompt?.trim()) {
            throw new Error("Separation prompt is required");
        }

        // Build content
        const content = [
            {
                type: "text",
                text: prompt.trim(),
            },
            {
                type: "audio_url",
                audio_url: {
                    url: audio.trim(),
                },
                role: "separate_audio",
            },
        ];

        // Build payload
        const payload = {
            model,
            content,
        };

        console.log("[SEEDANCE] Separating Audio:", payload);

        const data = await postToWorker(
            payload,
            "seedance/generate_audio",
            {
                model,
                task_type: "stemSeparation",
            }
        );

        console.log("[SEEDANCE] Audio separation response:", data);

        return {
            id: data?.id || data?.task_id || null,
            raw: data,
        };
    }


    /*
    // ================= GENERATE TTS =================
    public static async *generateTTS(
        options: TTSRequestOptions
    ): AsyncGenerator<TTSEvent> {

        const {
            voice_id,
            signal,
            model_id = "dola-seed-tts-3.0",
            ...body
        } = options;

        if (!voice_id?.trim()) {
            throw new Error("Voice ID is required");
        }

        if ((!body.text && !body.ssml) || (body.text && body.ssml)) {
            throw new Error("Provide either text or ssml, never both");
        }

        if (body.text && body.text.length > 10000) {
            throw new Error("Text cannot exceed 10000 characters");
        }

        console.log("[TTS] Generating speech:", {
            voice_id,
            model_id:model_id,
            text_length: body.text?.length,
            enable_subtitle: body.enable_subtitle,
        });

        console.log("[TTS REQUEST]", body);

        const response = await postToWorker(
            {
                ...body,
                model_id,
            },
            `seedance/generate_tts/${encodeURIComponent(voice_id)}`,
            {},
            "stream",
            signal,
        );

        if (!response.body) {
            throw new Error("[TTS] Empty response stream");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";

        try {
            while (true) {
                const { done, value } = await reader.read();

                if (done) break;

                buffer += decoder.decode(value, {
                    stream: true,
                });

                const lines = buffer.split("\n");
                buffer = lines.pop() || "";

                for (const line of lines) {
                    if (!line.trim()) continue;

                    let event: TTSEvent;

                    try {
                        event = JSON.parse(line);
                    } catch {
                        console.error("[TTS] Invalid JSONL:", line);
                        continue;
                    }

                    yield event;

                    if (
                        event.event === "final" ||
                        event.event === "error"
                    ) {
                        return;
                    }
                }
            }

            // Process remaining buffered data
            buffer += decoder.decode();

            if (buffer.trim()) {
                const event = JSON.parse(buffer) as TTSEvent;
                yield event;
            }

        } finally {
            reader.releaseLock();
        }
    }
    // ================= GENERATE COMPLETE TTS =================
    public static async generateTTSComplete(
        options: TTSRequestOptions
    ): Promise<Blob> {
        const audioChunks: Uint8Array[] = [];

        for await (const event of this.generateTTS(options)) {
            switch (event.event) {
                case "audio": {
                    const binary = atob(event.audio);
                    const bytes = new Uint8Array(binary.length);

                    for (let i = 0; i < binary.length; i++) {
                        bytes[i] = binary.charCodeAt(i);
                    }

                    audioChunks.push(bytes);
                    break;
                }

                case "error":
                    throw new Error(
                        event.error.message || "TTS generation failed"
                    );

                case "final":
                    break;
            }
        }

        if (audioChunks.length === 0) {
            throw new Error("TTS returned no audio data");
        }

        const totalLength = audioChunks.reduce(
            (total, chunk) => total + chunk.length,
            0
        );

        const combined = new Uint8Array(totalLength);
        let offset = 0;

        for (const chunk of audioChunks) {
            combined.set(chunk, offset);
            offset += chunk.length;
        }

        const format = options.output_format?.format;

        const mimeType =
            format === "ogg_opus"
                ? "audio/ogg"
                : format === "pcm"
                    ? "audio/pcm"
                    : "audio/mpeg";

        return new Blob([combined], { type: mimeType });
    }
    */


    // END CLASS
}



type Resolution = "1K" | "1.5K" | "2K";

type Aspect =
    | "1:1"
    | "4:3"
    | "3:4"
    | "16:9"
    | "9:16"
    | "3:2"
    | "2:3"
    | "21:9";

const resolutions: Record<Resolution, Partial<Record<Aspect, string>>> = {
    "1K": {
        "1:1": "1024x1024",
        "4:3": "1152x864",
        "3:4": "864x1152",
        "16:9": "1424x800",
        "9:16": "800x1424",
        "3:2": "1248x832",
        "2:3": "832x1248",
        "21:9": "1568x672",
    },
    "1.5K": {
        "1:1": "1536x1536",
        "4:3": "1792x1344",
        "3:4": "1344x1792",
        "16:9": "2048x1152",
        "9:16": "1152x2048",
        "3:2": "1872x1248",
        "2:3": "1248x1872",
        "21:9": "2352x1008",
    },
    "2K": {
        "1:1": "2048x2048",
        //"3:4": "1776x2368",
        //"3:4": "1770x2360",
        "4:3": "2304x1728",
        "3:4": "1728x2304",
        //"16:9": "2816x1584",
        //"9:16": "1584x2816",
        "16:9": "2560x1440",
        "9:16": "1440x2560",
        "3:2": "2496x1664",
        "2:3": "1664x2496",
        //"21:9": "3136x1344",
        "21:9": "3024x1296",
    },
};


function getResolution(
    resolution?: string,
    aspect?: string,
): string {
    const selectedAspect = aspect ?? "1:1";

    const validAspect = Object.keys(resolutions["1K"]).includes(
        selectedAspect,
    )
        ? selectedAspect as Aspect
        : "1:1";

    const selectedResolution =
        resolution && resolution in resolutions
            ? resolution as Resolution
            : "1K";

    if (resolution && !(resolution in resolutions)) {
        console.error(
            `[SEEDANCE] Unsupported resolution: ${resolution}. Defaulting to 1K.`,
        );
    }

    if (aspect && !Object.keys(resolutions["1K"]).includes(aspect)) {
        console.error(
            `[SEEDANCE] Unsupported aspect: ${aspect}. Defaulting to 1:1.`,
        );
    }

    return resolutions[selectedResolution][validAspect]
        ?? resolutions["1K"]["1:1"]!;
}


export async function imageUrlToBase64(url: string): Promise<{
    rawBase64: string;
    mime: string;
}> {
    //const response = await fetch(url);
    /*
    const encodedTarget = encodeURIComponent(url);
    const response = await fetch(
        `${WORKER_URL}/download-file?url=${encodedTarget}`,
        { credentials: "include", }
    );*/

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to download image: ${response.status}`);
    }

    const blob = await response.blob();

    const buffer = await blob.arrayBuffer();

    // Convert binary image data to Base64
    const bytes = new Uint8Array(buffer);
    let binary = "";

    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }

    return {
        rawBase64: btoa(binary),
        mime: blob.type || "image/png",
    };
}


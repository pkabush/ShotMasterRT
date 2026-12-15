import { ALL_FORMATS, AudioBufferSource, BlobSource, BufferTarget, CanvasSource, Conversion, Input, Mp4OutputFormat, Output, QUALITY_HIGH } from "mediabunny";
import type { LocalVideo } from "../fileSystem/LocalVideo";

export async function mb_trimLocalVideo(localVideo: LocalVideo) {
  localVideo.log();

  const input = new Input({
    formats: ALL_FORMATS, // Supporting all file formats
    source: new BlobSource(await localVideo.getFile()),
  });

  const duration = await input.computeDuration(); // in seconds
  console.log(duration);

  const output = new Output({
    format: new Mp4OutputFormat(),
    target: new BufferTarget(),
  });

  const conversion = await Conversion.init({
    input,
    output,
    trim: {
      start: localVideo.start_timecode,  // Start at 10 seconds
      end: localVideo.end_timecode,    // End at 25 seconds
    },
    video: {
      width: 1080,
      height: 1920,
      fit: 'contain',
      bitrate: 20_000_000,
      frameRate: 24,
    }
  });


  await conversion.execute();

  const resultBuffer = output.target.buffer;
  const blob = new Blob([resultBuffer!], { type: "video/mp4" });
  return blob;
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
}

async function getAudioDuration(audioBlob: Blob): Promise<number> {
  const input = new Input({
    source: new BlobSource(audioBlob),
    formats: ALL_FORMATS, // Ensures all container formats (.mp3, .wav, .aac, etc.) are matched
  });

  // Dynamically scans track frames to calculate exact duration in seconds
  const durationSeconds = await input.computeDuration();
  return durationSeconds;
}

interface ImageToVideoOptions {
  fps?: number;
  width?: number;
  height?: number;
}

/*
export async function mb_createVideoFromImageAndAudio(
  imageBlob: Blob,
  audioBlob: Blob,
  options: ImageToVideoOptions = {}
): Promise<Blob|null> {
  const { fps = 30, width = 720, height = 1280 } = options;

  // 1. EXTRACT DURATION DYNAMICALLY FROM AUDIO BLOB
  const durationSeconds = await getAudioDuration(audioBlob);
  // 1. Decode the audio blob into an AudioBuffer
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const audioArrayBuffer = await audioBlob.arrayBuffer();
  const audioBuffer = await audioContext.decodeAudioData(audioArrayBuffer);
  await audioContext.close();

  // 2. Load the image blob into an ImageBitmap for fast canvas rendering
  const imageBitmap = await createImageBitmap(imageBlob);

  // 3. Prepare the canvas and draw the image
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context from canvas');
  
  ctx.drawImage(imageBitmap, 0, 0, width, height);

  // 4. Setup the Mediabunny output container
  const output = new Output({
    format: new Mp4OutputFormat(),
    target: new BufferTarget(),
  });

  // 5. Add the video track using the canvas
  const videoSource = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate: QUALITY_HIGH,
  });
  output.addVideoTrack(videoSource);

  // 6. Add the audio track
  const audioSource = new AudioBufferSource({
    codec: 'aac',
    bitrate: QUALITY_HIGH,
  });
  output.addAudioTrack(audioSource);

  // 7. Process the media streams
  await output.start();

  // Write video frames sequentially
  const totalFrames = fps * durationSeconds;
  for (let frame = 0; frame < totalFrames; frame++) {
    await videoSource.add(frame / fps, 1 / fps);
  }

  // Push the decoded audio data
  await audioSource.add(audioBuffer);
  await audioSource.close();

  // 8. Finalize and return the result as a Blob
  await output.finalize();
  
  // Clean up the image asset memory
  imageBitmap.close();

  const finalVideoBuffer = output.target.buffer;
  if(!finalVideoBuffer) return null;
  return new Blob([finalVideoBuffer], { type: 'video/mp4' });
}
*/


export async function mb_createVideoFromImageAndAudio(
  imageBlob: Blob,
  audioBlob: Blob,
  options: ImageToVideoOptions = {}
): Promise<Blob | null> {
  const { fps = 30, width = 720, height = 1280 } = options;

  // 1. Get the audio duration
  const durationSeconds = await getAudioDuration(audioBlob);

  // 2. Decode the incoming audio
  const AudioContextClass =
    window.AudioContext || (window as any).webkitAudioContext;

  const audioContext = new AudioContextClass();

  let audioBuffer: AudioBuffer;

  try {
    const audioArrayBuffer = await audioBlob.arrayBuffer();
    const decodedBuffer = await audioContext.decodeAudioData(
      audioArrayBuffer
    );

    // 3. Convert mono to stereo, duplicating the audio to both channels
    const stereoBuffer = audioContext.createBuffer(
      2, // Left and right channels
      decodedBuffer.length,
      decodedBuffer.sampleRate
    );

    const leftChannel = stereoBuffer.getChannelData(0);
    const rightChannel = stereoBuffer.getChannelData(1);

    if (decodedBuffer.numberOfChannels === 1) {
      // Mono input: copy the same audio to both speakers
      const monoChannel = decodedBuffer.getChannelData(0);

      leftChannel.set(monoChannel);
      rightChannel.set(monoChannel);
    } else {
      // Stereo or multichannel input: preserve the existing stereo image
      leftChannel.set(decodedBuffer.getChannelData(0));
      rightChannel.set(decodedBuffer.getChannelData(1));
    }

    audioBuffer = stereoBuffer;
  } finally {
    await audioContext.close();
  }

  // 4. Load the image
  const imageBitmap = await createImageBitmap(imageBlob);

  try {
    // 5. Prepare the canvas
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get 2D context from canvas");

    ctx.drawImage(imageBitmap, 0, 0, width, height);

    // 6. Configure the MP4 output
    const output = new Output({
      format: new Mp4OutputFormat(),
      target: new BufferTarget(),
    });

    // 7. Add the video track
    const videoSource = new CanvasSource(canvas, {
      codec: "avc",
      bitrate: QUALITY_HIGH,
    });

    output.addVideoTrack(videoSource);

    // 8. Add the stereo audio track
    const audioSource = new AudioBufferSource({
      codec: "aac",
      bitrate: QUALITY_HIGH,
    });

    output.addAudioTrack(audioSource);

    // 9. Generate the video frames
    await output.start();

    const totalFrames = Math.ceil(fps * durationSeconds);

    for (let frame = 0; frame < totalFrames; frame++) {
      await videoSource.add(frame / fps, 1 / fps);
    }

    // 10. Encode the stereo audio
    await audioSource.add(audioBuffer);
    await audioSource.close();

    // 11. Finalize the MP4
    await output.finalize();

    const finalVideoBuffer = output.target.buffer;

    if (!finalVideoBuffer) return null;

    return new Blob([finalVideoBuffer], {
      type: "video/mp4",
    });
  } finally {
    imageBitmap.close();
  }
}



interface CompressVideoOptions {
  targetHeight?: number;
  bitrate?: number;
  vertical?: boolean;
  onProgress?: (progress: number) => void;
  log?: boolean;
}

export async function mb_compressLocalVideo(
  localVideo: LocalVideo,
  options: CompressVideoOptions = {}
): Promise<Blob> {

  const {
    targetHeight,
    bitrate = 2_500_000,
    vertical = true,
    onProgress,
    log = true,
  } = options;

  const startTime = performance.now();

  const logInfo = (...args: unknown[]) => {
    if (log) console.log("[Mediabunny]", ...args);
  };

  const formatSize = (bytes: number) => {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds)) return "--";

    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);

    return `${minutes}:${secs.toString().padStart(2, "0")}`;
  };

  try {
    logInfo("Starting video compression...");
    localVideo.log();

    // 1. Load input
    const file = await localVideo.getFile();

    logInfo("Original file:", file.name, formatSize(file.size));

    const input = new Input({
      formats: ALL_FORMATS,
      source: new BlobSource(file),
    });

    // 2. Read video information
    const videoTrack = await input.getPrimaryVideoTrack();

    if (!videoTrack) {
      throw new Error("No video track found");
    }

    const originalWidth = videoTrack.displayWidth;
    const originalHeight = videoTrack.displayHeight;

    const duration = await input.computeDuration();

    logInfo("Original resolution:", `${originalWidth}x${originalHeight}`);
    logInfo("Duration:", formatTime(duration));
    logInfo("Target bitrate:", `${(bitrate / 1_000_000).toFixed(2)} Mbps`);

    // 3. Configure video options
    const videoOptions: {
      width?: number;
      height?: number;
      fit?: "contain";
      bitrate: number;
    } = {
      bitrate,
    };

    if (targetHeight !== undefined) {
      if (!Number.isFinite(targetHeight) || targetHeight <= 0) {
        throw new Error("targetHeight must be greater than zero");
      }

      const targetDimension = vertical
        ? originalWidth
        : originalHeight;

      const scale = Math.min(1, targetHeight / targetDimension);

      videoOptions.width =
        Math.max(2, Math.floor(originalWidth * scale / 2) * 2);

      videoOptions.height =
        Math.max(2, Math.floor(originalHeight * scale / 2) * 2);

      videoOptions.fit = "contain";
    }
    // 4. Configure output
    const output = new Output({
      format: new Mp4OutputFormat(),
      target: new BufferTarget(),
    });

    const conversion = await Conversion.init({
      input,
      output,
      video: videoOptions,
    });

    if (!conversion.isValid) {
      throw new Error(
        `Invalid conversion: ${JSON.stringify(conversion.discardedTracks)}`
      );
    }

    // 5. Progress tracking
    let lastLoggedProgress = -1;

    conversion.onProgress = (progress, processedTime) => {
      const percentage = Math.floor(progress * 100);

      const elapsed = (performance.now() - startTime) / 1000;

      const eta =
        progress > 0
          ? (elapsed / progress) * (1 - progress)
          : Infinity;

      // Update UI callback
      onProgress?.(percentage);

      // Log every 5%
      const progressStep = Math.floor(percentage / 5) * 5;

      if (progressStep !== lastLoggedProgress) {
        lastLoggedProgress = progressStep;

        logInfo(
          `Progress: ${percentage}%`,
          `| Processed: ${formatTime(processedTime)}/${formatTime(duration)}`,
          `| Elapsed: ${formatTime(elapsed)}`,
          `| ETA: ${formatTime(eta)}`
        );
      }
    };

    // 6. Execute conversion
    logInfo("Encoding started...");

    await conversion.execute();

    // 7. Get result
    const resultBuffer = output.target.buffer;

    if (!resultBuffer) {
      throw new Error("Video compression produced no output");
    }

    const blob = new Blob([resultBuffer], {
      type: "video/mp4",
    });

    const elapsed = (performance.now() - startTime) / 1000;

    const savedBytes = file.size - blob.size;
    const savedPercentage =
      file.size > 0
        ? (savedBytes / file.size) * 100
        : 0;

    // 8. Final logging
    logInfo("Compression completed!");
    logInfo("------------------------------");
    logInfo("Original size:", formatSize(file.size));
    logInfo("Compressed size:", formatSize(blob.size));
    logInfo(
      "Saved:",
      formatSize(Math.max(0, savedBytes)),
      `(${savedPercentage.toFixed(1)}%)`
    );
    logInfo("Processing time:", formatTime(elapsed));
    logInfo("------------------------------");

    onProgress?.(100);

    return blob;

  } catch (error) {
    console.error("[Mediabunny] Compression failed:", error);
    throw error;
  }
}

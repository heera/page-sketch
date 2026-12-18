/**
 * Screen recording: the tab (or a window or the screen) as a video, with
 * every edit, drawing and blur made while it runs. Uses the browser's own
 * "choose what to share" prompt (getDisplayMedia), so it needs no extension
 * permission; the video is made here (MediaRecorder) and saved as a file.
 * Nothing is uploaded.
 */
import { bar, showToast } from '../ui/toolbar.js';

/**
 * Formats in order of preference: MP4 opens everywhere (Chrome 126+), WebM otherwise.
 */
const TYPES = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];

/**
 * How the file is saved; tests replace it.
 */
export const recording = { save: download };

let recorder = null;
let stream = null;
let chunks = [];
let startedAt = 0;
let ticker = 0;
let badge = null;
let stopCopy = null;

/**
 * The widest video made, in px; a Retina screen captures at twice its size, which only makes the file big.
 */
const MAX_WIDTH = 1920;

/**
 * Whether frames can be copied at one size as they come (Chrome); elsewhere WebM is used.
 */
function canKeepSize() {
    // @ts-ignore: Chrome's MediaStreamTrackProcessor, not in the DOM types yet
    return typeof MediaStreamTrackProcessor === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

/**
 * A copy of the captured stream whose picture keeps the size of the first frame
 * (at most MAX_WIDTH wide, even sides as H.264 wants): later frames of another
 * size are scaled to fit, centred on black. The sound goes along unchanged.
 * Frames come from the track itself, not a timer, so they keep coming when the tab is hidden.
 *
 * @param {MediaStream} input
 * @returns {Promise<MediaStream>}
 */
export async function fixedSize(input) {
    const track = input.getVideoTracks()[0];
    // @ts-ignore: Chrome's MediaStreamTrackProcessor
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    let running = true;
    let sized = false;

    const draw = (frame) => {
        const width = frame.displayWidth;
        const height = frame.displayHeight;

        // A new canvas is 300×150, so the first frame sets the size, not "no size yet".
        if (!sized) {
            sized = true;
            const scale = Math.min(1, MAX_WIDTH / width);

            canvas.width = Math.round((width * scale) / 2) * 2;
            canvas.height = Math.round((height * scale) / 2) * 2;
        }

        const fit = Math.min(canvas.width / width, canvas.height / height);
        const w = width * fit;
        const h = height * fit;

        context.fillStyle = '#000';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(frame, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    };

    // The first frame sets the size before the recorder starts.
    const first = await reader.read();

    if (first.value) {
        draw(first.value);
        first.value.close();
    }

    (async () => {
        while (running) {
            const { value, done } = await reader.read().catch(() => ({ value: null, done: true }));

            if (done) {
                break;
            }

            draw(value);
            value.close();
        }
    })();

    const output = canvas.captureStream(30);

    input.getAudioTracks().forEach((item) => output.addTrack(item));
    stopCopy = () => {
        running = false;
        reader.cancel().catch(() => {});
        output.getTracks().forEach((item) => item.stop());
    };

    return output;
}

export function isRecording() {
    return Boolean(recorder);
}

/**
 * Starts a recording, or stops the one running.
 */
export async function toggleRecording() {
    if (recorder) {
        stopRecording();
        return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') {
        showToast('This browser cannot record the screen here');
        return;
    }

    try {
        stream = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: 30, cursor: 'always' },
            // The tab's own sound, when the browser offers it. No microphone: that would ask the site for it.
            audio: true,
            // Chrome: offer "this tab" first.
            preferCurrentTab: true,
            selfBrowserSurface: 'include',
        });
    } catch (error) {
        stream = null;
        showToast(error.name === 'NotAllowedError' ? 'Recording cancelled' : `Could not record: ${error.message}`);
        return;
    }

    const steady = canKeepSize();
    const type = TYPES.find((item) => (steady || !item.includes('mp4')) && MediaRecorder.isTypeSupported(item)) ?? '';
    // MP4 (H.264) breaks for good when the frame size changes mid-video, and it does: the browser's
    // "sharing this tab" bar shrinks the tab right after the start, a window gets resized. So MP4 is
    // made from a copy of the video at one fixed size; WebM copes with size changes by itself.
    const source = type.includes('mp4') ? await fixedSize(stream) : stream;

    recorder = new MediaRecorder(source, type ? { mimeType: type, videoBitsPerSecond: 5_000_000 } : {});
    chunks = [];
    recorder.addEventListener('dataavailable', (event) => event.data.size && chunks.push(event.data));
    recorder.addEventListener('stop', finish);
    // The browser's own "Stop sharing" ends it too.
    stream.getVideoTracks()[0]?.addEventListener('ended', stopRecording);
    recorder.start(1000);
    startedAt = Date.now();
    showBadge();
}

export function stopRecording() {
    if (recorder?.state === 'recording') {
        recorder.stop();
    }
}

function finish() {
    const type = recorder.mimeType || 'video/webm';
    const blob = new Blob(chunks, { type });
    const length = clock(Date.now() - startedAt);
    const name = `page-sketch-recording-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.${type.includes('mp4') ? 'mp4' : 'webm'}`;

    stream.getTracks().forEach((track) => track.stop());
    stopCopy?.();
    stopCopy = null;
    recorder = null;
    stream = null;
    chunks = [];
    hideBadge();

    if (blob.size) {
        recording.save(blob, name);
        showToast(`Recording saved: ${name} (${length})`);
    } else {
        showToast('The recording was empty, so nothing was saved');
    }
}

/**
 * The red "● 0:12 Stop" button on the toolbar while recording.
 */
function showBadge() {
    badge ??= Object.assign(document.createElement('button'), { className: 'rec', title: 'Stop recording and save the video' });
    badge.onclick = stopRecording;
    bar.querySelector('.tools').prepend(badge);

    const tick = () => (badge.innerHTML = `<span class="rec-dot"></span>${clock(Date.now() - startedAt)} · Stop`);

    tick();
    clearInterval(ticker);
    ticker = setInterval(tick, 500);
}

function hideBadge() {
    clearInterval(ticker);
    badge?.remove();
}

function clock(ms) {
    const seconds = Math.floor(ms / 1000);

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function download(blob, name) {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });

    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

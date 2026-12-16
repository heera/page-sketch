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

    const type = TYPES.find((item) => MediaRecorder.isTypeSupported(item)) ?? '';

    recorder = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 5_000_000 } : {});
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

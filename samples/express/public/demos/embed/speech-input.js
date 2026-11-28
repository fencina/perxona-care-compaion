// Keep the session open across turns; send silence while the agent responds.
export function createSpeechInput({ button, status, onTranscript, onStart }) {
  let session = null;
  let paused = false;
  let resumeTimer;
  function setPaused(value) {
    clearTimeout(resumeTimer);
    if (value) {
      paused = true;
      if (session) status.textContent = 'Microphone paused while the assistant responds…';
    } else {
      // Let speaker playback and queued capture frames drain before listening again.
      resumeTimer = setTimeout(() => {
        paused = false;
        if (session?.node) status.textContent = 'Listening… Speak, then pause to send.';
      }, 350);
    }
  }
  function stop() {
    const current = session;
    session = null;
    if (!current) return;
    clearTimeout(current.timer);
    current.stream?.getTracks().forEach((track) => track.stop());
    current.source?.disconnect();
    current.node?.disconnect();
    void current.context?.close().catch(() => {});
    current.socket?.close();
    button.textContent = 'Talk';
    button.setAttribute('aria-pressed', 'false');
    status.textContent = '';
  }
  button.addEventListener('click', async () => {
    if (session) { stop(); return; }
    const current = { stream: null, context: null, source: null, node: null, socket: null, timer: null };
    session = current;
    button.textContent = 'Stop';
    button.setAttribute('aria-pressed', 'true');
    status.textContent = 'Connecting microphone…';
    const fail = () => {
      if (session !== current) return;
      stop();
      status.textContent = 'Could not use the microphone. Check permission and try again.';
    };
    current.timer = setTimeout(fail, 60_000);
    try {
      onStart();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
      } });
      if (session !== current) { stream.getTracks().forEach((track) => track.stop()); return; }
      current.stream = stream;
      stream.getTracks().forEach((track) => track.addEventListener('ended', fail));
      const response = await fetch('/api/speech-to-text/token', { method: 'POST' });
      if (!response.ok) throw new Error('Speech token unavailable');
      const { token } = await response.json();
      if (session !== current) return;
      const context = new AudioContext({ sampleRate: 16000 });
      current.context = context;
      await context.resume();
      await context.audioWorklet.addModule('./pcm-worklet.js');
      if (session !== current) return;
      const params = new URLSearchParams({ token, model_id: 'scribe_v2_realtime',
        audio_format: 'pcm_16000', commit_strategy: 'vad', vad_silence_threshold_secs: '1.2' });
      const socket = new WebSocket(`wss://api.elevenlabs.io/v1/speech-to-text/realtime?${params}`);
      current.socket = socket;
      socket.onerror = fail;
      socket.onclose = fail;
      socket.onmessage = (event) => {
        if (session !== current) return;
        try {
          const data = JSON.parse(event.data);
          if (data.message_type === 'session_started') {
            clearTimeout(current.timer);
            status.textContent = paused ? 'Microphone paused while the assistant responds…'
              : 'Listening… Speak, then pause to send.';
            const node = new AudioWorkletNode(context, 'pcm-capture');
            current.node = node;
            node.port.onmessage = ({ data: buffer }) => {
              if (session !== current || socket.readyState !== WebSocket.OPEN) return;
              if (socket.bufferedAmount > 256000) { fail(); return; }
              // Silence keeps the connection alive without exposing the avatar's audio.
              if (paused) new Uint8Array(buffer).fill(0);
              let binary = '';
              for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
              socket.send(JSON.stringify({ message_type: 'input_audio_chunk',
                audio_base_64: btoa(binary), sample_rate: 16000 }));
            };
            current.source = context.createMediaStreamSource(stream);
            current.source.connect(node);
            node.connect(context.destination); // worklet outputs silence
          } else if (data.message_type === 'partial_transcript') {
            if (!paused) status.textContent = data.text || 'Listening…';
          } else if (data.message_type === 'committed_transcript' && data.text?.trim()) {
            if (!paused) {
              setPaused(true);
              onTranscript(data.text.trim());
            }
          } else if (data.error || data.message_type === 'error') fail();
        } catch { fail(); }
      };
    } catch { fail(); }
  });
  window.addEventListener('pagehide', stop);
  return { stop, setPaused };
}

import React, { useEffect, useRef, useState } from 'react';

import { formatDuration } from '../../../data/v2/stories';
import { recordingPath, type Recording } from '../../../utils/pieceStories';
import { withMount } from '../../../utils/v2/mount';

/**
 * Adrian's voice, joined to the plaque under the art (P57), where someone is
 * already looking. He adds a recording in Studio (/admin/piece-story). Until a
 * piece has one, nothing here is drawn and nobody sees that it is missing.
 * It plays only when touched. The words on it are PROPOSED.
 */
const VoiceLine: React.FC<{ voice: Recording | null | undefined }> = ({ voice }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<'rest' | 'playing' | 'failed'>('rest');
  const [at, setAt] = useState(0);
  const id = voice?.id;
  useEffect(() => { setState('rest'); setAt(0); }, [id]);
  if (!voice) return null;

  const press = () => {
    const a = audio.current;
    if (!a) return;
    if (state === 'playing') { a.pause(); return; }
    a.play().then(() => setState('playing'), () => setState('failed'));
  };
  const left = Math.max(0, Math.round(voice.seconds - at));
  return (
    <div className="v2-voice" data-voice={state} data-story-media="voice">
      <audio
        key={voice.id}
        ref={audio}
        preload="none"
        onPlay={() => setState('playing')}
        onPause={() => setState((s) => (s === 'playing' ? 'rest' : s))}
        onEnded={() => { setState('rest'); setAt(0); }}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
      >
        <source src={withMount(recordingPath('voice', voice.id))} type="audio/mp4" />
      </audio>
      <button type="button" className="v2-voice-go" onClick={press} data-voice-go>
        <span>{state === 'playing' ? 'Pause' : at > 0 ? 'Go on listening' : 'Hear it from Adrian'}</span>
        <span className="v2-voice-time">{formatDuration(at > 0 ? left : voice.seconds)}</span>
        <span className="v2-voice-line" aria-hidden="true" style={{ transform: `scaleX(${Math.min(1, at / Math.max(1, voice.seconds)).toFixed(4)})` }} />
      </button>
      {state === 'failed' && <p role="status" className="v2-voice-said">The recording could not be played. Try again in a moment.</p>}
      {voice.said && (
        <details className="v2-voice-said" data-said>
          <summary className="v2-link v2-hit cursor-pointer text-sm">Read what is said</summary>
          <div className="whitespace-pre-line">{voice.said}</div>
        </details>
      )}
    </div>
  );
};

export default VoiceLine;

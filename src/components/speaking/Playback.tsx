import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Plays the recording back from memory and reports how far it is, in seconds. */
export function Playback({ audio, onTime }: { audio: Blob; onTime: (seconds: number) => void }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState<string>();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const u = URL.createObjectURL(audio);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [audio]);

  // The browser's own time event only fires about four times a second.
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => onTime(ref.current?.currentTime ?? 0), 100);
    return () => clearInterval(t);
  }, [playing, onTime]);

  return (
    <>
      <audio ref={ref} src={url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <Button variant="outline" onClick={() => { if (playing) ref.current?.pause(); else void ref.current?.play().catch(() => setPlaying(false)); }}>
        {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Listen back"}
      </Button>
    </>
  );
}

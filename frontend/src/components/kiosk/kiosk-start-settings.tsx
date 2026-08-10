import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coffee, Settings, Volume2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const BGM_URL_KEY = 'jraum-kiosk-bgm-url';
const YT_VOL_KEY = 'jraum-kiosk-yt-volume';
const VOICE_VOL_KEY = 'jraum-kiosk-voice-volume';

const CHANNELS = [
  { to: '/church', label: '교회' },
  { to: '/worship', label: 'Worship' },
  { to: '/church/manage', label: '관리' },
] as const;

function readStored(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function VolumeRow({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </Label>
        <span className="text-xs tabular-nums text-muted-foreground">{value}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={cn(
          'h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-cta',
          '[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cta',
        )}
      />
    </div>
  );
}

/**
 * 키오스크 시작 화면 구석 톱니 설정.
 * 유튜브/음성 볼륨 · 카페지기 · 채널. 결제수단은 메인 카드에만.
 */
export function KioskStartSettings({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [bgmUrl, setBgmUrl] = useState(() => readStored(BGM_URL_KEY, ''));
  const [ytVol, setYtVol] = useState(() => Number(readStored(YT_VOL_KEY, '70')));
  const [voiceVol, setVoiceVol] = useState(() => Number(readStored(VOICE_VOL_KEY, '80')));

  useEffect(() => {
    try {
      localStorage.setItem(BGM_URL_KEY, bgmUrl);
      localStorage.setItem(YT_VOL_KEY, String(ytVol));
      localStorage.setItem(VOICE_VOL_KEY, String(voiceVol));
    } catch {
      /* ignore */
    }
  }, [bgmUrl, ytVol, voiceVol]);

  return (
    <div className={cn(className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="키오스크 설정"
            className={cn(
              'flex size-12 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs',
              'transition-[background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
              'hover:bg-muted active:scale-[0.97]',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            )}
          >
            <Settings className="size-5" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" side="bottom" className="font-kiosk w-80 gap-0 p-0">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">키오스크 설정</p>
            <p className="mt-0.5 text-xs text-muted-foreground">음악·음성·채널</p>
          </div>

          <div className="flex flex-col gap-4 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Volume2 className="size-4 text-area-jraum-text" aria-hidden />
              유튜브 음악
            </div>
            <Input
              value={bgmUrl}
              onChange={(e) => setBgmUrl(e.target.value)}
              placeholder="YouTube URL"
              aria-label="유튜브 음악 URL"
              className="text-sm"
            />
            <VolumeRow id="yt-vol" label="유튜브 볼륨" value={ytVol} onChange={setYtVol} />
            <VolumeRow id="voice-vol" label="음성 볼륨" value={voiceVol} onChange={setVoiceVol} />
            <p className="text-xs text-muted-foreground">실제 재생·TTS 연동은 이후 스텝에서 연결합니다</p>
          </div>

          <div className="border-t border-border px-2 py-2">
            <Button
              asChild
              variant="ghost"
              size="lg"
              className="h-11 w-full justify-start gap-2 px-3"
              onClick={() => setOpen(false)}
            >
              <Link to="/jraum/keeper">
                <Coffee className="size-4" aria-hidden />
                카페지기 화면
              </Link>
            </Button>
          </div>

          <div className="border-t border-border px-2 py-2">
            <p className="px-3 pb-1 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              채널
            </p>
            <div className="flex flex-col">
              {CHANNELS.map((c) => (
                <Button
                  key={c.to}
                  asChild
                  variant="ghost"
                  size="lg"
                  className="h-10 w-full justify-start px-3"
                  onClick={() => setOpen(false)}
                >
                  <Link to={c.to}>{c.label}</Link>
                </Button>
              ))}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

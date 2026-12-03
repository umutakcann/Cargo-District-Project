import {it,expect,vi} from 'vitest';
import {AudioEngine} from '../src/audio/AudioEngine';
it('handling audio is gated by actual activity, context, volume and rate limit',()=>{
 const engine=new AudioEngine();
 const audio=engine as unknown as {ctx:{state:string;currentTime:number};sfxVol:number;tone:ReturnType<typeof vi.fn>;noise:ReturnType<typeof vi.fn>};
 audio.ctx={state:'running',currentTime:0};audio.sfxVol=1;audio.tone=vi.fn();audio.noise=vi.fn();
 engine.warehouse(false);expect(audio.tone).not.toHaveBeenCalled();
 engine.warehouse(true);expect(audio.tone).toHaveBeenCalledTimes(2);expect(audio.noise).toHaveBeenCalledTimes(1);
 engine.warehouse(true);expect(audio.tone).toHaveBeenCalledTimes(2);
 audio.ctx.currentTime=3;audio.sfxVol=0;engine.warehouse(true);expect(audio.tone).toHaveBeenCalledTimes(2);
 audio.sfxVol=1;audio.ctx.state='suspended';engine.warehouse(true);expect(audio.tone).toHaveBeenCalledTimes(2);
 audio.ctx.state='running';engine.warehouse(true);expect(audio.tone).toHaveBeenCalledTimes(4);
});
